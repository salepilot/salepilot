import { useCallback, useEffect, useRef, useState, type ClipboardEvent } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, Icon, IconButton, Input, Skeleton } from '@salepilot/ui';
import { ApiError, type CpMfaEnrollment } from '@/shared/api';
import { t } from '@/shared/i18n';
import { nowMs } from '@/shared/lib';
import { ErrorState, LoadingRegion } from '@/shared/ui';
import { requestMfaEnrollConfirm, requestMfaEnrollStart, type EnrolledSession } from '../api/authApi';
import { describeCodeFailure, type AccessFailure } from '../lib/accessErrors';
import { CODE_LENGTH, codeSchema, readPastedText, sanitizeCode, type CodeValues } from '../lib/accessSchemas';
import { copyText, groupEvery } from '../lib/localFile';
import { useCountdown } from '../lib/useCountdown';
import { MFA_MAX_ATTEMPTS, SECRET_GROUP_SIZE } from '../session/session.constants';
import { AccessAlert } from './AccessAlert';
import type { MfaChallenge } from './CredentialsStep';

interface MfaEnrollStepProps {
  challenge: MfaChallenge;
  /** Vuelve al paso 1 (conservando el correo), con o sin aviso. */
  onRestart: (reason: 'attempts' | 'expired' | null) => void;
  /** Alta confirmada: la sesión ya está abierta en el servidor; los códigos se muestran en el paso siguiente. */
  onEnrolled: (enrolled: EnrolledSession) => void;
}

type CopyFeedback = 'copied' | 'failed' | null;

/**
 * Paso 2 del alta del segundo factor (`mfaStatus: enroll`): pide el secreto con el reto, lo muestra en grupos de 4 con
 * copiar (solo icono, 44×44) y el enlace `otpauth://`, y confirma con un código de 6 dígitos. Sin QR ni dependencias:
 * la clave se teclea o se abre el enlace en el móvil. El secreto y el reto viven solo en el estado de este paso.
 */
export const MfaEnrollStep = ({ challenge, onRestart, onEnrolled }: MfaEnrollStepProps) => {
  const [enrollment, setEnrollment] = useState<CpMfaEnrollment | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  /** Intentos ya consumidos del reto: el servidor cuenta también el inicio del alta (5 por reto). */
  const [attempts, setAttempts] = useState(0);
  const [failure, setFailure] = useState<AccessFailure | null>(null);
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback>(null);
  const waiting = useCountdown(blockedUntil);
  const started = useRef(false);

  const {
    control,
    handleSubmit,
    setFocus,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CodeValues>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } });

  // El reto vence (5 min): al llegar la hora se vuelve al paso 1 en vez de dejar escribir un código inútil.
  useEffect(() => {
    const timer = setTimeout(() => onRestart('expired'), Math.max(0, challenge.expiresAt - nowMs()));
    return () => clearTimeout(timer);
  }, [challenge.expiresAt, onRestart]);

  const start = useCallback((): void => {
    setLoadError(null);
    requestMfaEnrollStart(challenge.mfaToken)
      .then((result) => {
        setEnrollment(result);
        setAttempts((used) => used + 1);
      })
      .catch((error: unknown) => {
        // Un 401 es un reto vencido, agotado o de otro propósito: no hay nada que reintentar con él.
        if (error instanceof ApiError && error.status === 401) onRestart('expired');
        else setLoadError(error);
      });
  }, [challenge.mfaToken, onRestart]);

  // UNA petición de inicio por reto (también en el doble montaje de desarrollo): cada una gasta un intento del reto.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start();
  }, [start]);

  const copySecret = async (secret: string): Promise<void> => {
    setCopyFeedback((await copyText(secret)) ? 'copied' : 'failed');
  };

  const onSubmit = handleSubmit(async ({ code }) => {
    setFailure(null);
    try {
      onEnrolled(await requestMfaEnrollConfirm({ mfaToken: challenge.mfaToken, code }));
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
      setFailure(result);
      if (result.waitSeconds) setBlockedUntil(nowMs() + result.waitSeconds * 1000);
      reset({ code: '' });
      setFocus('code');
    }
  });

  const blocked = waiting > 0;
  const message = blocked && failure ? t('access.errors.rateLimited', { seconds: waiting }) : failure?.message;

  return (
    <div className="flex flex-col gap-4">
      <p className="break-all text-sm text-[var(--color-text-muted)]">{t('access.mfaFor', { email: challenge.email })}</p>
      <p className="text-sm text-[var(--color-text-muted)]">{t('access.enroll.intro')}</p>

      <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-[var(--color-text)]">
        <li>{t('access.enroll.stepApp')}</li>
        <li>{t('access.enroll.stepCode')}</li>
      </ol>

      {loadError !== null ? <ErrorState error={loadError} title={t('access.enroll.loadErrorTitle')} onRetry={start} /> : null}

      {enrollment === null && loadError === null ? (
        <LoadingRegion className="flex flex-col gap-3">
          <Skeleton className="h-[5.5rem] rounded-xl" />
          <Skeleton className="h-11 rounded-xl" />
        </LoadingRegion>
      ) : null}

      {enrollment ? (
        <section aria-labelledby="enroll-secret-label" className="flex flex-col gap-3">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
            <p id="enroll-secret-label" className="text-xs font-medium text-[var(--color-text-muted)]">
              {t('access.enroll.secretLabel')}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <code className="min-w-0 flex-1 select-all break-words font-mono text-base tracking-wider text-[var(--color-text)]">
                {groupEvery(enrollment.secret, SECRET_GROUP_SIZE)}
              </code>
              <IconButton
                aria-label={t('access.enroll.copySecret')}
                variant="outline"
                className="shrink-0"
                icon={<Icon name="Copy" size="sm" />}
                onClick={() => void copySecret(enrollment.secret)}
              />
            </div>
            <p className="mt-2 text-xs text-[var(--color-text-muted)]">{t('access.enroll.secretHint')}</p>
          </div>
          <p role="status" aria-live="polite" className={copyFeedback ? 'text-sm text-[var(--color-text-muted)]' : 'sr-only'}>
            {copyFeedback === 'copied' ? t('access.enroll.secretCopied') : copyFeedback === 'failed' ? t('access.enroll.copyFailed') : ''}
          </p>
          <a
            href={enrollment.otpauthUri}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] px-4 text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          >
            <Icon name="ExternalLink" size="sm" />
            {t('access.enroll.openApp')}
          </a>
        </section>
      ) : null}

      {message ? <AccessAlert message={message} requestId={failure?.requestId} /> : null}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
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
                maxLength={CODE_LENGTH}
                disabled={enrollment === null}
                className="text-center font-mono text-xl tracking-[0.5em]"
              />
            </FormField>
          )}
        />
        <Button type="submit" size="lg" fullWidth isLoading={isSubmitting} disabled={blocked || enrollment === null}>
          <Icon name="ShieldCheck" size="sm" />
          {isSubmitting ? t('access.enroll.confirming') : t('access.enroll.confirm')}
        </Button>
      </form>

      <Button variant="ghost" fullWidth onClick={() => onRestart(null)}>
        <Icon name="ArrowLeft" size="sm" />
        {t('access.changeAccount')}
      </Button>
    </div>
  );
};
