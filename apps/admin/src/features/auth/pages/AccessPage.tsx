import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Icon, Skeleton } from '@salepilot/ui';
import { usePageTitle } from '@/shared/hooks';
import { t, type TranslationKey } from '@/shared/i18n';
import { EnvironmentBanner, LoadingRegion } from '@/shared/ui';
import { CredentialsStep, type MfaChallenge } from '../components/CredentialsStep';
import { MfaStep } from '../components/MfaStep';
import { safeReturnPath } from '../lib/returnPath';
import { useSession } from '../session/SessionContext';
import { HOME_PATH, RETURN_PARAM, type SessionNotice } from '../session/session.constants';

type RestartReason = 'attempts' | 'expired';

const SESSION_NOTICE_TEXT: Record<SessionNotice, TranslationKey> = {
  signed_out: 'session.endedSignedOut',
  signed_out_unconfirmed: 'session.endedSignedOutUnconfirmed',
  inactivity: 'session.endedInactivity',
  revoked: 'session.endedRevoked',
};

const RESTART_TEXT: Record<RestartReason, TranslationKey> = {
  attempts: 'access.errors.attemptsExhausted',
  expired: 'access.errors.challengeExpired',
};

/**
 * Acceso en dos pasos dentro de la misma ruta: correo y contraseña → código TOTP. El segundo paso se puede
 * retornar al primero sin perder el correo. Si ya hay sesión, vuelve a la ruta pedida (validada) o al inicio.
 */
const AccessPage = () => {
  const { status, notice, clearNotice } = useSession();
  const [params] = useSearchParams();
  const [challenge, setChallenge] = useState<MfaChallenge | null>(null);
  const [rememberedEmail, setRememberedEmail] = useState('');
  const [restartReason, setRestartReason] = useState<RestartReason | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  usePageTitle('routeTitles.access');

  const isMfaStep = challenge !== null;
  // Foco al <h1> al entrar y en cada cambio de paso: el lector de pantalla anuncia dónde está la persona.
  useEffect(() => {
    if (status !== 'restoring') headingRef.current?.focus({ preventScroll: true });
  }, [isMfaStep, status]);

  // El correo ya quedó recordado al crear el reto: volver al paso 1 solo descarta el reto (y con él el mfaToken).
  const restart = useCallback((reason: RestartReason | null) => {
    setChallenge(null);
    setRestartReason(reason);
  }, []);

  if (status === 'authenticated') {
    return <Navigate to={safeReturnPath(params.get(RETURN_PARAM)) ?? HOME_PATH} replace />;
  }

  // Restaurando la sesión: esqueleto con la forma de la tarjeta, para no mostrar el formulario y saltar al shell.
  if (status === 'restoring') {
    return (
      <div className="flex min-h-dvh flex-col bg-[var(--color-surface-subtle)]">
        <EnvironmentBanner />
        <LoadingRegion className="flex flex-1 items-center justify-center p-4">
          <Skeleton className="h-96 w-full max-w-md rounded-2xl" />
        </LoadingRegion>
      </div>
    );
  }

  const info = restartReason ? RESTART_TEXT[restartReason] : notice ? SESSION_NOTICE_TEXT[notice] : null;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-surface-subtle)]">
      <EnvironmentBanner />
      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex flex-col gap-2">
            <Icon name="ShieldCheck" size="xl" variant="primary" />
            <p className="text-xs font-medium text-[var(--color-text-muted)]">{isMfaStep ? t('access.step2') : t('access.step1')}</p>
            <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
              {isMfaStep ? t('access.mfaTitle') : t('access.title')}
            </h1>
            {!isMfaStep ? <p className="text-sm text-[var(--color-text-muted)]">{t('access.subtitle')}</p> : null}
          </div>

          {info ? (
            <p role="status" className="mb-4 rounded-xl border border-[var(--color-info-text)]/30 bg-[var(--color-info-bg)] px-3 py-2 text-sm text-[var(--color-info-text)]">
              {t(info)}
            </p>
          ) : null}

          {challenge ? (
            <MfaStep challenge={challenge} onRestart={restart} />
          ) : (
            <CredentialsStep
              initialEmail={rememberedEmail}
              onSubmitStart={() => {
                setRestartReason(null);
                clearNotice();
              }}
              onChallenge={(next) => {
                setRememberedEmail(next.email);
                setChallenge(next);
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default AccessPage;
