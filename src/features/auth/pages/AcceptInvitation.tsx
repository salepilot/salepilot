import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { authPath, panelPath } from '@/shared/navigation';
import { Button, Card, Icon, Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { ApiError } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import { useAcceptInvitationMutation } from '../api/useAuthApi';
import { useAuth } from '../model/AuthContext';
import {
  INVITATION_QUERY_PARAM,
  invitationState,
  isAlreadyMemberError,
  isInvalidInvitationError,
  isInvitationToken,
  readInvitationToken,
} from '../model/invitation';

type Outcome = 'invalid' | 'alreadyMember' | 'failed';

/**
 * Aceptar una invitación del equipo (enlace del correo: `/accept-invitation?token=`).
 * El token se lee una vez y se quita de la dirección; queda en el estado de navegación (memoria del router),
 * nunca en el almacenamiento del navegador. Con sesión se acepta aquí; sin sesión se sigue al registro o al acceso.
 */
export const AcceptInvitation = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, isLoadingSession, user, switchTenant } = useAuth();
  const accept = useAcceptInvitationMutation();
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [requestError, setRequestError] = useState<unknown>(null);

  const queryToken = searchParams.get(INVITATION_QUERY_PARAM);
  const token = readInvitationToken(location.state) ?? (isInvitationToken(queryToken) ? queryToken : null);

  // El token sale de la barra de direcciones (historial, capturas, referer) y se conserva en el estado del router.
  useEffect(() => {
    if (queryToken !== null) {
      navigate(authPath.acceptInvitation(), { replace: true, state: token ? invitationState(token) : null });
    }
  }, [navigate, queryToken, token]);

  useEffect(() => {
    if (!isLoadingSession) h1Ref.current?.focus({ preventScroll: true });
  }, [isLoadingSession, token]);

  const handleAccept = async () => {
    if (!token) return;
    setOutcome(null);
    try {
      const joined = await accept.mutateAsync(token);
      await switchTenant(joined.tenantId);
      navigate(panelPath.dashboard(), { replace: true });
    } catch (error: unknown) {
      setRequestError(error);
      if (isInvalidInvitationError(error)) setOutcome('invalid');
      else if (isAlreadyMemberError(error)) setOutcome('alreadyMember');
      else setOutcome('failed');
    }
  };

  const goToSignup = () => {
    if (token) navigate(authPath.signup(), { state: invitationState(token) });
  };

  const goToLogin = () => {
    if (!token) return;
    // El acceso devuelve a `state.from`; el token viaja en la dirección de retorno y esta pantalla lo vuelve a quitar.
    const search = `?${INVITATION_QUERY_PARAM}=${encodeURIComponent(token)}`;
    navigate(authPath.login(), { state: { from: { pathname: authPath.acceptInvitation(), search } } });
  };

  if (isLoadingSession) {
    return (
      <Card className="w-full space-y-stack-md p-surface">
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton className="mx-auto h-7 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </Card>
    );
  }

  if (!token) {
    return (
      <Card className="w-full space-y-stack-md p-surface text-center">
        <Icon size="2xl" name="CircleAlert" className="mx-auto text-[var(--color-danger-text)]" />
        <h1 ref={h1Ref} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
          {t('auth.invitation.missingTitle')}
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">{t('auth.invitation.missingDescription')}</p>
        <Button variant="secondary" fullWidth onClick={() => navigate(authPath.login())}>
          <Icon name="LogIn" size="sm" />
          {t('auth.signInLink')}
        </Button>
      </Card>
    );
  }

  const message =
    outcome === 'invalid'
      ? t('auth.invitation.invalid')
      : outcome === 'alreadyMember'
        ? t('auth.invitation.alreadyMember')
        : outcome === 'failed'
          ? requestError instanceof ApiError
            ? withRequestId(t('auth.invitation.failed'), requestError, t('errors.requestId'))
            : t('auth.invitation.failed')
          : null;

  return (
    <Card className="w-full space-y-stack-md p-surface">
      <div className="space-y-stack-sm text-center">
        <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold tracking-tight text-[var(--color-text)] outline-none">
          {t('auth.invitation.title')}
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">{t('auth.invitation.description')}</p>
        <p className="text-xs text-[var(--color-text-muted)]">
          {isAuthenticated && user ? t('auth.invitation.signedInAs', { email: user.email }) : t('auth.invitation.guestHint')}
        </p>
      </div>

      {message && (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-[var(--color-danger-bg)] p-3 text-xs text-[var(--color-danger-text)]">
          <Icon size="sm" name="CircleAlert" className="shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {isAuthenticated ? (
        outcome === 'alreadyMember' ? (
          <Button variant="primary" fullWidth onClick={() => navigate(panelPath.dashboard(), { replace: true })}>
            <Icon name="ArrowRight" size="sm" />
            {t('auth.invitation.goToPanel')}
          </Button>
        ) : (
          <Button variant="primary" fullWidth isLoading={accept.isPending} onClick={() => void handleAccept()}>
            <Icon name="UserCheck" size="sm" />
            {t('auth.invitation.accept')}
          </Button>
        )
      ) : (
        <div className="flex flex-col gap-2">
          <Button variant="primary" fullWidth onClick={goToSignup}>
            <Icon name="UserPlus" size="sm" />
            {t('auth.invitation.createAccount')}
          </Button>
          <Button variant="secondary" fullWidth onClick={goToLogin}>
            <Icon name="LogIn" size="sm" />
            {t('auth.invitation.haveAccount')}
          </Button>
        </div>
      )}
    </Card>
  );
};
