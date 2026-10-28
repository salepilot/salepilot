import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { Card, Spinner } from '@/shared/ui';
import { apiClient, attemptTokenRefresh, setAccessToken } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { AUTH_PATHS, PANEL_PATHS } from '@/app/router/paths';
import { useAuth } from '../model/AuthContext';
import { parseAccessReturn, type AccessReturnOutcome } from '../model/accessReturn';
import { toSessionUser } from '../model/sessionUser';
import { googleSignupResumeState } from '../model/signupResume';
import { ACCESS_METHODS_PATH, IDENTITY_LINKED_STATE } from '../model/auth.constants';

type ReturnFailure = 'oauth_failed' | 'rate_limited';

/**
 * Retorno de Google. La URL solo trae status/reason (nunca tokens): se leen una vez, se limpian de
 * la barra de direcciones y el access token se obtiene con /auth/refresh (cookie HttpOnly).
 */
export const AccessReturn = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { startSession } = useAuth();
  const [searchParams] = useSearchParams();
  const [failure, setFailure] = useState<ReturnFailure | null>(null);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  // El parámetro se lee una sola vez; StrictMode ejecuta los efectos dos veces.
  const outcomeRef = useRef<AccessReturnOutcome | null>(null);
  const startedRef = useRef(false);
  if (outcomeRef.current === null) outcomeRef.current = parseAccessReturn(searchParams);

  useEffect(() => {
    h1Ref.current?.focus();
  }, [failure]);

  useEffect(() => {
    const outcome = outcomeRef.current;
    if (startedRef.current || outcome === null) return;
    startedRef.current = true;

    const finishSignedIn = async (destination: string) => {
      const token = await attemptTokenRefresh();
      const me = token ? await apiClient.GET('/auth/me') : null;
      if (!token || !me?.data) {
        setAccessToken(null);
        setFailure('oauth_failed');
        return;
      }
      startSession(token, toSessionUser(me.data));
      navigate(destination, { replace: true });
    };

    if (outcome.status === 'ok' && outcome.reason === 'identity_linked') {
      // Vinculación: la sesión ya estaba activa (AuthProvider la restauró); solo se vuelve a Métodos de acceso.
      navigate(ACCESS_METHODS_PATH, { replace: true, state: { [IDENTITY_LINKED_STATE.key]: IDENTITY_LINKED_STATE.value } });
    } else if (outcome.status === 'new') {
      navigate(AUTH_PATHS.signup, { replace: true, state: googleSignupResumeState });
    } else if (outcome.status === 'error') {
      // Se limpia la URL para que un refresco no repita el mensaje.
      navigate(AUTH_PATHS.accessReturn, { replace: true });
      setFailure(outcome.reason);
    } else {
      void finishSignedIn(outcome.reason === 'welcome' ? `${PANEL_PATHS.root}${PANEL_PATHS.welcome}` : PANEL_PATHS.root);
    }
  }, [navigate, startSession]);

  if (failure) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4">
        <Card className="w-full max-w-sm p-6 sm:p-8 text-center space-y-4">
          <AlertCircle className="mx-auto w-10 h-10 text-[var(--color-danger-text)]" aria-hidden="true" />
          <h1 ref={h1Ref} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
            {t('auth.access.returnErrorTitle')}
          </h1>
          <p role="alert" className="text-sm text-[var(--color-text-muted)]">
            {failure === 'rate_limited' ? t('auth.access.returnRateLimited') : t('auth.accessError.providerFailed')}
          </p>
          <Link to={AUTH_PATHS.login} className="inline-block font-bold text-[var(--color-primary)] underline">
            {t('auth.access.returnBackToLogin')}
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4">
      <Card className="w-full max-w-sm p-6 sm:p-8 text-center space-y-4" role="status">
        <Spinner />
        <h1 ref={h1Ref} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
          {t('auth.access.returnTitle')}
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">{t('auth.access.returnLoading')}</p>
      </Card>
    </div>
  );
};
