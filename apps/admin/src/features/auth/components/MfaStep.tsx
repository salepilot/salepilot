import { useEffect, useState, type ClipboardEvent } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, Icon, Input } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { nowMs } from '@/shared/lib';
import { requestMfaVerify } from '../api/authApi';
import { describeCodeFailure } from '../lib/accessErrors';
import { codeSchema, readPastedText, sanitizeCode, type CodeValues } from '../lib/accessSchemas';
import { useCountdown } from '../lib/useCountdown';
import { useSession } from '../session/SessionContext';
import { MFA_MAX_ATTEMPTS } from '../session/session.constants';
import type { MfaChallenge } from './CredentialsStep';

interface MfaStepProps {
  challenge: MfaChallenge;
  /** Vuelve al paso 1 (conservando el correo), con o sin aviso. */
  onRestart: (reason: 'attempts' | 'expired' | null) => void;
}

/**
 * Paso 2: código TOTP de 6 dígitos. Reintenta hasta el tope de intentos del servidor (5) o hasta que el reto venza
 * (5 min); en ambos casos vuelve al paso 1. El `mfaToken` vive solo en el estado del componente (memoria).
 */
export const MfaStep = ({ challenge, onRestart }: MfaStepProps) => {
  const { establish } = useSession();
  const [attempts, setAttempts] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null);
  const waiting = useCountdown(blockedUntil);

  const {
    control,
    handleSubmit,
    setFocus,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CodeValues>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } });

  // El reto vence a los 5 min (`expiresIn`): al llegar la hora se vuelve al paso 1 en vez de dejar escribir un código inútil.
  useEffect(() => {
    const wait = Math.max(0, challenge.expiresAt - nowMs());
    const timer = setTimeout(() => onRestart('expired'), wait);
    return () => clearTimeout(timer);
  }, [challenge.expiresAt, onRestart]);

  const onSubmit = handleSubmit(async ({ code }) => {
    setFailure(null);
    try {
      const session = await requestMfaVerify({ mfaToken: challenge.mfaToken, code });
      establish(session.account, session.expiresIn);
    } catch (error) {
      const result = describeCodeFailure(error, attempts);
      if (result.rejected) {
        const used = attempts + 1;
        setAttempts(used);
        if (used >= MFA_MAX_ATTEMPTS) {
          onRestart('attempts');
          return;
        }
      }
      setFailure(result.message);
      if (result.waitSeconds) setBlockedUntil(nowMs() + result.waitSeconds * 1000);
      reset({ code: '' });
      setFocus('code');
    }
  });

  const blocked = waiting > 0;
  const message = blocked && failure ? t('access.errors.rateLimited', { seconds: waiting }) : failure;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <p className="break-all text-sm text-[var(--color-text-muted)]">{t('access.mfaFor', { email: challenge.email })}</p>
      <p className="text-sm text-[var(--color-text-muted)]">{t('access.mfaHint')}</p>
      <p className="text-xs text-[var(--color-text-muted)]">{t('access.mfaHelp')}</p>

      {message ? (
        <p role="alert" className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-3 py-2 text-sm text-[var(--color-danger-text)]">
          {message}
        </p>
      ) : null}

      <Controller
        control={control}
        name="code"
        render={({ field }) => (
          <FormField label={t('access.codeLabel')} error={errors.code?.message} required>
            <Input
              ref={field.ref}
              name={field.name}
              value={field.value}
              onBlur={field.onBlur}
              onChange={(event) => field.onChange(sanitizeCode(event.target.value))}
              onPaste={(event: ClipboardEvent<HTMLInputElement>) => {
                event.preventDefault();
                field.onChange(sanitizeCode(readPastedText(event)));
              }}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className="text-center font-mono text-xl tracking-[0.5em]"
            />
          </FormField>
        )}
      />

      <Button type="submit" size="lg" fullWidth isLoading={isSubmitting} disabled={blocked}>
        <Icon name="ShieldCheck" size="sm" />
        {isSubmitting ? t('access.verifying') : t('access.verify')}
      </Button>
      <Button variant="ghost" fullWidth onClick={() => onRestart(null)}>
        <Icon name="ArrowLeft" size="sm" />
        {t('access.changeAccount')}
      </Button>
    </form>
  );
};
