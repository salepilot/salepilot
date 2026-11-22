import { Suspense, useEffect } from 'react';
import { authPath, useHistoryScrollRestoration } from '@/shared/navigation';
import type { ReactNode } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { BrandLogo, Button, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useAuth } from '@/features/auth';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { AuthPageSkeleton } from '@/app/components/PageSkeletons';
import { MAIN_CONTENT_ID } from '@/app/hooks/focus.constants';

interface OnboardingLayoutProps {
  children?: ReactNode;
}

/**
 * Marco del onboarding: solo marca, negocio y salida. Sin barra lateral ni menú del panel mientras la
 * persona no ha configurado su tienda, para que la única tarea en pantalla sea la de bienvenida.
 */
export const OnboardingLayout = ({ children }: OnboardingLayoutProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, logout, clearPostAuthPath } = useAuth();
  const { isOffline } = useRouteFocusAndTitle();
  useHistoryScrollRestoration();

  // Ya se llegó a donde mandaba el inicio de sesión: el destino pendiente deja de aplicar.
  useEffect(() => {
    clearPostAuthPath();
  }, [clearPostAuthPath]);

  const handleLogout = async () => {
    await logout();
    navigate(authPath.login());
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--color-surface-subtle)] text-[var(--color-text)]">
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2.5 focus:bg-[var(--color-primary)] focus:text-[var(--color-primary-contrast)] focus:rounded-xl focus:font-bold focus:shadow-2xl focus:outline-none"
      >
        {t('layout.skipToContent')}
      </a>

      {isOffline && (
        <div role="alert" className="flex items-center justify-center gap-2 bg-[var(--color-warning-solid)] px-4 py-2 text-center text-xs font-bold text-[var(--color-on-warning-solid)]">
          <Icon name="WifiOff" size="sm" className="text-[var(--color-on-warning-solid)]" />
          <span>{t('layout.offlineBanner')}</span>
        </div>
      )}

      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 sm:px-6">
        <BrandLogo variant="full" className="h-8 w-[132px]" alt={t('common.appName')} />
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {user?.companyName && (
            <p className="hidden min-w-0 truncate text-xs font-semibold text-[var(--color-text-muted)] sm:block sm:max-w-[16rem]">
              {user.companyName}
            </p>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={() => void handleLogout()}>
            <Icon name="LogOut" size="sm" className="mr-1.5" />
            <span>{t('layout.logout')}</span>
          </Button>
        </div>
      </header>

      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-10">
        <Suspense fallback={<AuthPageSkeleton />}>{children ?? <Outlet />}</Suspense>
      </main>
    </div>
  );
};
