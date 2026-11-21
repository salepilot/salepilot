import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { ErrorState, PageHeader, Skeleton, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useAccessMethods } from '../api/useAuthApi';
import { AccessOfflineNotice } from '../components/AccessOfflineNotice';
import { GoogleMethodCard } from '../components/GoogleMethodCard';
import { PasswordMethodCard } from '../components/PasswordMethodCard';
import { PasskeysCard } from '../components/PasskeysCard';
import { UpcomingMethodsCard } from '../components/UpcomingMethodsCard';
import { useAuth } from '../model/AuthContext';
import { findGoogleIdentity, isUpcomingMethodsVisible } from '../model/accessMethods';
import { isGoogleAuthEnabled } from '../model/google';
import { isPasskeyAuthEnabled } from '../model/passkey';
import { IDENTITY_LINKED_STATE } from '../model/auth.constants';

const hasLinkedState = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && IDENTITY_LINKED_STATE.key in state && state[IDENTITY_LINKED_STATE.key] === IDENTITY_LINKED_STATE.value;

/** Seguridad → Métodos de acceso: contraseña, Google, passkeys y, más adelante, verificación en dos pasos. */
export const AccessMethods = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { showSuccess } = useToast();
  const location = useLocation();
  const { data: methods, isLoading, isError, error, refetch } = useAccessMethods();
  const announcedRef = useRef(false);

  // Al volver de Google con la vinculación hecha, se avisa una sola vez.
  useEffect(() => {
    if (announcedRef.current || !hasLinkedState(location.state)) return;
    announcedRef.current = true;
    showSuccess(t('auth.methods.google.linkedToast'));
  }, [location.state, showSuccess, t]);

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-stack-lg`}>
      <PageHeader title={t('auth.methods.title')} description={t('auth.methods.subtitle')} />

      <AccessOfflineNotice />

      {isLoading && (
        <div role="status" aria-busy="true" className="space-y-4">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton height={176} className="w-full rounded-2xl" />
          <Skeleton height={112} className="w-full rounded-2xl" />
        </div>
      )}

      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}

      {methods && user && (
        <>
          <PasswordMethodCard hasPassword={methods.password} email={user.email} />
          {isGoogleAuthEnabled() && <GoogleMethodCard identityId={findGoogleIdentity(methods)?.id} />}
          {isPasskeyAuthEnabled() && <PasskeysCard />}
          {isUpcomingMethodsVisible() && <UpcomingMethodsCard />}
        </>
      )}
    </div>
  );
};
