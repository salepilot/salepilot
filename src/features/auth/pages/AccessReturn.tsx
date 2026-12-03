import { useEffect, useRef, useState } from 'react';
import { authPath, panelPath } from '@/shared/navigation';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, Icon, Spinner, TextLink } from '@/shared/ui';
import { apiClient, attemptTokenRefresh, setAccessToken } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { useAuth } from '../model/AuthContext';
import { parseAccessReturn, type AccessReturnOutcome } from '../model/accessReturn';
import { mfaResumeState } from '../model/mfa';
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
    h1Ref.current?.focus({ preventScroll: true });
  }, [failure]);

  useEffect(() => {
    const outcome = outcomeRef.current;
    if (startedRef.current || outcome === null) return;
    startedRef.current = true;

    const finishSignedIn = async (destination: string) => {
      try {
        const token = await attemptTokenRefresh();
        const me = token ? await apiClient.GET('/auth/me') : null;
        if (!token || !me?.data) {
          setAccessToken(null);
          setFailure('oauth_failed');
          return;
        }
        startSession(token, toSessionUser(me.data));
        navigate(destination, { replace: true });
      } catch {
        // Red caída o error inesperado: sin esto la pantalla quedaba en blanco para siempre.
        setAccessToken(null);
        setFailure('oauth_failed');
      }
    };

    if (outcome.status === 'ok' && outcome.reason === 'identity_linked') {
      // Vinculación: la sesión ya estaba activa (AuthProvider la restauró); solo se vuelve a Métodos de acceso.
      navigate(ACCESS_METHODS_PATH, { replace: true, state: { [IDENTITY_LINKED_STATE.key]: IDENTITY_LINKED_STATE.value } });
    } else if (outcome.status === 'ok' && outcome.reason === 'mfa_required') {
      navigate(authPath.login(), { replace: true, state: mfaResumeState });
    } else if (outcome.status === 'new') {
      navigate(authPath.signup(), { replace: true, state: googleSignupResumeState });
    } else if (outcome.status === 'error') {
      // Se limpia la URL para que un refresco no repita el mensaje.
      navigate(authPath.accessReturn(), { replace: true });
      setFailure(outcome.reason);
    } else {
      void finishSignedIn(outcome.reason === 'welcome' ? panelPath.welcome() : panelPath.root());
    }
  }, [navigate, startSession]);

  if (failure) {
    return (
      <Card className="w-full p-6 sm:p-8 text-center space-y-4">
          <Icon size="2xl" name="CircleAlert" className="mx-auto text-[var(--color-danger-text)]" />
          <h1 ref={h1Ref} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
            {t('auth.access.returnErrorTitle')}
          </h1>
          <p role="alert" className="text-sm text-[var(--color-text-muted)]">
            {failure === 'rate_limited' ? t('auth.access.returnRateLimited') : t('auth.accessError.providerFailed')}
          </p>
          <TextLink to={authPath.login()} standalone trailingIcon="ArrowRight">
            {t('auth.access.returnBackToLogin')}
          </TextLink>
        </Card>
    );
  }

  // Mientras se confirma la sesión se avisa con un estado de carga, no con una pantalla en blanco.
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3">
      <Spinner />
      <p className="text-sm text-[var(--color-text-muted)]">{t('auth.access.returnProcessing')}</p>
    </div>
  );
};
