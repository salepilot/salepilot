import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Icon, Skeleton } from '@salepilot/ui';
import { usePageTitle } from '@/shared/hooks';
import { t, type TranslationKey } from '@/shared/i18n';
import { EnvironmentBanner, LoadingRegion } from '@/shared/ui';
import type { EnrolledSession } from '../api/authApi';
import { CredentialsStep, type MfaChallenge } from '../components/CredentialsStep';
import { MfaEnrollStep } from '../components/MfaEnrollStep';
import { MfaStep } from '../components/MfaStep';
import { RecoveryCodesPanel } from '../components/RecoveryCodesPanel';
import { safeReturnPath } from '../lib/returnPath';
import { useSession } from '../session/SessionContext';
import { HOME_PATH, RETURN_PARAM, type SessionNotice } from '../session/session.constants';

type RestartReason = 'attempts' | 'expired';
type AccessStep = 'credentials' | 'verify' | 'enroll' | 'codes';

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

/** Rótulo del paso y título (`h1`) de cada paso: el alta tiene un paso más (los códigos de recuperación). */
const STEP_TEXT: Record<AccessStep, { eyebrow: TranslationKey; title: TranslationKey }> = {
  credentials: { eyebrow: 'access.step1', title: 'access.title' },
  verify: { eyebrow: 'access.step2', title: 'access.mfaTitle' },
  enroll: { eyebrow: 'access.step2of3', title: 'access.enroll.title' },
  codes: { eyebrow: 'access.step3of3', title: 'access.codes.title' },
};

/**
 * Acceso por pasos dentro de la misma ruta: correo y contraseña → código TOTP (o de recuperación); o, si la cuenta no
 * tiene TOTP y su ventana de alta está abierta, → alta del segundo factor → códigos de recuperación (una sola vez).
 * Cada paso puede volver al primero sin perder el correo. Si ya hay sesión, vuelve a la ruta pedida o al inicio.
 */
const AccessPage = () => {
  const { status, notice, clearNotice, establish } = useSession();
  const [params] = useSearchParams();
  const [challenge, setChallenge] = useState<MfaChallenge | null>(null);
  const [rememberedEmail, setRememberedEmail] = useState('');
  const [restartReason, setRestartReason] = useState<RestartReason | null>(null);
  /** Alta recién confirmada: los códigos viven SOLO aquí (estado local), nunca en storage, URL ni estado global. */
  const [enrolled, setEnrolled] = useState<EnrolledSession | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  usePageTitle('routeTitles.access');

  const step: AccessStep = enrolled ? 'codes' : challenge === null ? 'credentials' : challenge.mfaStatus === 'enroll' ? 'enroll' : 'verify';

  // Foco al <h1> al entrar y en cada cambio de paso: el lector de pantalla anuncia dónde está la persona.
  useEffect(() => {
    if (status !== 'restoring') headingRef.current?.focus({ preventScroll: true });
  }, [step, status]);

  // La sesión se abre cuando los códigos ya están en pantalla: así el paso de los códigos se pinta antes de que la
  // sesión autenticada pueda redirigir al inicio (y la inactividad y la renovación empiezan a contar desde ya).
  const enrolledSession = enrolled?.session ?? null;
  useEffect(() => {
    if (enrolledSession) establish(enrolledSession.account, enrolledSession.expiresIn);
  }, [enrolledSession, establish]);

  // El correo ya quedó recordado al crear el reto: volver al paso 1 solo descarta el reto (y con él el mfaToken).
  const restart = useCallback((reason: RestartReason | null) => {
    setChallenge(null);
    setRestartReason(reason);
  }, []);

  const onEnrolled = useCallback((next: EnrolledSession) => {
    setChallenge(null);
    setEnrolled(next);
  }, []);

  if (status === 'authenticated' && enrolled === null) {
    return <Navigate to={safeReturnPath(params.get(RETURN_PARAM)) ?? HOME_PATH} replace />;
  }

  // Restaurando la sesión: esqueleto con la forma de la tarjeta, para no mostrar el formulario y saltar al shell.
  if (status === 'restoring') {
    return (
      <div className="flex min-h-dvh flex-col bg-[var(--color-surface-subtle)]">
        <EnvironmentBanner />
        <main className="flex flex-1 items-center justify-center p-4">
          <LoadingRegion className="flex w-full justify-center">
            <Skeleton className="h-96 w-full max-w-md rounded-2xl" />
          </LoadingRegion>
        </main>
      </div>
    );
  }

  const info = restartReason ? RESTART_TEXT[restartReason] : notice ? SESSION_NOTICE_TEXT[notice] : null;
  const text = STEP_TEXT[step];

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-surface-subtle)]">
      <EnvironmentBanner />
      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex flex-col gap-2">
            <Icon name="ShieldCheck" size="xl" variant="primary" />
            <p className="text-xs font-medium text-[var(--color-text-muted)]">{t(text.eyebrow)}</p>
            <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
              {t(text.title)}
            </h1>
            {step === 'credentials' ? <p className="text-sm text-[var(--color-text-muted)]">{t('access.subtitle')}</p> : null}
          </div>

          {info && step !== 'codes' ? (
            <p role="status" className="mb-4 rounded-xl border border-[var(--color-info-text)]/30 bg-[var(--color-info-bg)] px-3 py-2 text-sm text-[var(--color-info-text)]">
              {t(info)}
            </p>
          ) : null}

          {enrolled ? (
            <RecoveryCodesPanel
              codes={enrolled.recoveryCodes}
              email={enrolled.session.account.email}
              doneLabel={t('access.codes.continue')}
              onDone={() => setEnrolled(null)}
            />
          ) : challenge?.mfaStatus === 'enroll' ? (
            <MfaEnrollStep challenge={challenge} onRestart={restart} onEnrolled={onEnrolled} />
          ) : challenge ? (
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
