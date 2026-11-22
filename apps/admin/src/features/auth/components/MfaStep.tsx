import { useEffect, useState, type ClipboardEvent } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, Icon, Input } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { nowMs } from '@/shared/lib';
import { requestMfaVerify } from '../api/authApi';
import { describeCodeFailure, type AccessFailure } from '../lib/accessErrors';
import {
  CODE_LENGTH,
  codeSchema,
  readPastedText,
  RECOVERY_CODE_CHARS,
  recoveryCodeSchema,
  sanitizeCode,
  sanitizeRecoveryCode,
  type CodeValues,
} from '../lib/accessSchemas';
import { useCountdown } from '../lib/useCountdown';
import { useSession } from '../session/SessionContext';
import { MFA_MAX_ATTEMPTS } from '../session/session.constants';
import { AccessAlert } from './AccessAlert';
import type { MfaChallenge } from './CredentialsStep';

type CodeMode = 'totp' | 'recovery';

interface MfaStepProps {
  challenge: MfaChallenge;
  /** Vuelve al paso 1 (conservando el correo), con o sin aviso. */
  onRestart: (reason: 'attempts' | 'expired' | null) => void;
}

interface CodeFormProps {
  mode: CodeMode;
  blocked: boolean;
  /** El modo lo cambió la persona: el foco va al campo nuevo en vez de quedarse en el documento. */
  focusOnMount: boolean;
  onSubmitCode: (code: string) => Promise<boolean>;
}

/** Formulario de un modo (TOTP o recuperación): se monta de nuevo al cambiar de modo, con su propio esquema y campo vacío. */
const CodeForm = ({ mode, blocked, focusOnMount, onSubmitCode }: CodeFormProps) => {
  const isRecovery = mode === 'recovery';
  const sanitize = isRecovery ? sanitizeRecoveryCode : sanitizeCode;
  const {
    control,
    handleSubmit,
    setFocus,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CodeValues>({ resolver: zodResolver(isRecovery ? recoveryCodeSchema : codeSchema), defaultValues: { code: '' } });

  useEffect(() => {
    if (focusOnMount) setFocus('code');
  }, [focusOnMount, setFocus]);

  const onSubmit = handleSubmit(async ({ code }) => {
    const accepted = await onSubmitCode(code);
    if (!accepted) {
      reset({ code: '' });
      setFocus('code');
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Controller
        control={control}
        name="code"
        render={({ field }) => (
          <FormField label={isRecovery ? t('access.recoveryLabel') : t('access.codeLabel')} error={errors.code?.message} required>
            <Input
              ref={field.ref}
              name={field.name}
              value={field.value}
              onBlur={field.onBlur}
              onChange={(event) => field.onChange(sanitize(event.target.value))}
              onPaste={(event: ClipboardEvent<HTMLInputElement>) => {
                event.preventDefault();
                field.onChange(sanitize(readPastedText(event)));
              }}
              type="text"
              inputMode={isRecovery ? 'text' : 'numeric'}
              autoComplete={isRecovery ? 'off' : 'one-time-code'}
              autoCapitalize={isRecovery ? 'characters' : undefined}
              spellCheck={false}
              maxLength={isRecovery ? RECOVERY_CODE_CHARS + 1 : CODE_LENGTH}
              className={isRecovery ? 'text-center font-mono text-lg tracking-[0.2em]' : 'text-center font-mono text-xl tracking-[0.5em]'}
            />
          </FormField>
        )}
      />

      <Button type="submit" size="lg" fullWidth isLoading={isSubmitting} disabled={blocked}>
        <Icon name="ShieldCheck" size="sm" />
        {isSubmitting ? t('access.verifying') : t('access.verify')}
      </Button>
    </form>
  );
};

/**
 * Paso 2: código TOTP de 6 dígitos o, si la persona perdió la app, un código de recuperación `XXXXX-XXXXX`. Reintenta
 * hasta el tope de intentos del servidor (5, compartido por los dos modos) o hasta que el reto venza (5 min); en ambos
 * casos vuelve al paso 1. El `mfaToken` vive solo en el estado del componente (memoria).
 */
export const MfaStep = ({ challenge, onRestart }: MfaStepProps) => {
  const { establish } = useSession();
  const [mode, setMode] = useState<CodeMode>('totp');
  const [switched, setSwitched] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [failure, setFailure] = useState<AccessFailure | null>(null);
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null);
  const waiting = useCountdown(blockedUntil);

  // El reto vence a los 5 min (`expiresIn`): al llegar la hora se vuelve al paso 1 en vez de dejar escribir un código inútil.
  useEffect(() => {
    const wait = Math.max(0, challenge.expiresAt - nowMs());
    const timer = setTimeout(() => onRestart('expired'), wait);
    return () => clearTimeout(timer);
  }, [challenge.expiresAt, onRestart]);

  const submitCode = async (code: string): Promise<boolean> => {
    setFailure(null);
    try {
      const session = await requestMfaVerify({ mfaToken: challenge.mfaToken, code });
      establish(session.account, session.expiresIn);
      return true;
    } catch (error) {
      const result = describeCodeFailure(error, attempts);
      if (result.rejected) {
        const used = attempts + 1;
        setAttempts(used);
        if (used >= MFA_MAX_ATTEMPTS) {
          onRestart('attempts');
          return false;
        }
      }
      setFailure(result);
      if (result.waitSeconds) setBlockedUntil(nowMs() + result.waitSeconds * 1000);
      return false;
    }
  };

  const switchMode = (): void => {
    setFailure(null);
    setSwitched(true);
    setMode((current) => (current === 'totp' ? 'recovery' : 'totp'));
  };

  const blocked = waiting > 0;
  const message = blocked && failure ? t('access.errors.rateLimited', { seconds: waiting }) : failure?.message;
  const isRecovery = mode === 'recovery';

  return (
    <div className="flex flex-col gap-4">
      <p className="break-all text-sm text-[var(--color-text-muted)]">{t('access.mfaFor', { email: challenge.email })}</p>
      <p className="text-sm text-[var(--color-text-muted)]">{isRecovery ? t('access.recoveryHint') : t('access.mfaHint')}</p>

      {message ? <AccessAlert message={message} requestId={failure?.requestId} /> : null}

      <CodeForm key={mode} mode={mode} blocked={blocked} focusOnMount={switched} onSubmitCode={submitCode} />

      <Button variant="ghost" fullWidth onClick={switchMode}>
        <Icon name={isRecovery ? 'Smartphone' : 'KeyRound'} size="sm" />
        {isRecovery ? t('access.useTotp') : t('access.useRecovery')}
      </Button>
      {!isRecovery ? <p className="text-xs text-[var(--color-text-muted)]">{t('access.mfaHelp')}</p> : null}
      <Button variant="ghost" fullWidth onClick={() => onRestart(null)}>
        <Icon name="ArrowLeft" size="sm" />
        {t('access.changeAccount')}
      </Button>
    </div>
  );
};
