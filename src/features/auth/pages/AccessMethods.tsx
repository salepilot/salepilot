import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertBanner, ErrorState, PageHeader, Skeleton, useToast } from '@/shared/ui';
import { useOnlineStatus } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useAccessMethods, usePasskeys } from '../api/useAuthApi';
import { GoogleMethodCard } from '../components/GoogleMethodCard';
import { PasswordMethodCard } from '../components/PasswordMethodCard';
import { PasskeysCard } from '../components/PasskeysCard';
import { TwoFactorCard } from '../components/TwoFactorCard';
import { UpcomingMethodsCard } from '../components/UpcomingMethodsCard';
import { useAuth } from '../model/AuthContext';
import { countAccessMethods, findGoogleIdentity, isUpcomingMethodsVisible } from '../model/accessMethods';
import { isGoogleAuthEnabled } from '../model/google';
import { isTwoFactorAuthEnabled } from '../model/mfa';
import { isPasskeyAuthEnabled } from '../model/passkey';
import { IDENTITY_LINKED_STATE } from '../model/auth.constants';

const hasLinkedState = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && IDENTITY_LINKED_STATE.key in state && state[IDENTITY_LINKED_STATE.key] === IDENTITY_LINKED_STATE.value;

/** Seguridad → Métodos de acceso: contraseña, Google, passkeys y verificación en dos pasos. */
export const AccessMethods = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { showSuccess } = useToast();
  const location = useLocation();
  const { data: methods, isLoading, isError, error, refetch } = useAccessMethods();
  const isOnline = useOnlineStatus();
  // La misma consulta de la tarjeta de passkeys (react-query la comparte): con ella se sabe si queda un solo método.
  const passkeysQuery = usePasskeys();
  const announcedRef = useRef(false);

  // Al volver de Google con la vinculación hecha, se avisa una sola vez.
  useEffect(() => {
    if (announcedRef.current || !hasLinkedState(location.state)) return;
    announcedRef.current = true;
    showSuccess(t('auth.methods.google.linkedToast'));
  }, [location.state, showSuccess, t]);

  // Con las passkeys sin cargar no se sabe cuántos métodos hay: no se bloquea nada y el servidor decide (409).
  const passkeyCount = isPasskeyAuthEnabled() ? passkeysQuery.data?.length : 0;
  const isLastMethod = methods !== undefined && passkeyCount !== undefined && countAccessMethods(methods, passkeyCount) <= 1;

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-stack-lg`}>
      <PageHeader title={t('auth.methods.title')} description={t('auth.methods.subtitle')} />

      {!isOnline && <AlertBanner variant="warning" title={t('auth.methods.offlineTitle')} description={t('auth.methods.offlineDesc')} />}

      {isLoading && (
        <div role="status" aria-busy="true" className="space-y-4">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton height={176} className="w-full rounded-2xl" />
          <Skeleton height={112} className="w-full rounded-2xl" />
          <Skeleton height={176} className="w-full rounded-2xl" />
        </div>
      )}

      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}

      {methods && user && (
        <>
          <PasswordMethodCard hasPassword={methods.password} email={user.email} />
          {isGoogleAuthEnabled() && <GoogleMethodCard identityId={findGoogleIdentity(methods)?.id} hasPassword={methods.password} email={user.email} isLastMethod={isLastMethod} />}
          {isPasskeyAuthEnabled() && <PasskeysCard hasPassword={methods.password} hasGoogle={methods.google} email={user.email} isLastMethod={isLastMethod} />}
          {isTwoFactorAuthEnabled() && <TwoFactorCard hasPassword={methods.password} email={user.email} />}
          {isUpcomingMethodsVisible() && <UpcomingMethodsCard />}
        </>
      )}
    </div>
  );
};
