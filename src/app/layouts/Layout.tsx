import { Fragment, Suspense, useState, useRef, useEffect } from 'react';
import { authPath, panelPath, useHistoryScrollRestoration } from '@/shared/navigation';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo, SmartLink } from '@/shared/ui';
import { APP_CONTAINER_CLASSES } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { useIsDevEnvironmentActive } from '@/shared/config/devEnvironment';
import type { TranslationKey } from '@/shared/i18n/types';
import { TrialManagerBanner, Icon, NoticeBar, TextLink } from '@/shared/ui';
import { useTrial } from '@/shared/entitlements';
import { BusinessSwitcher, useAuth } from '@/features/auth';
import { useApp } from '@/app/providers/AppContext';
import { useMaintenance } from '@/app/providers';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { formatDateTime } from '@/shared/i18n/formatters';
import { RealtimeStatusBanner, useRealtime } from '@/shared/realtime';
import { useRealtimeSync } from '@/shared/realtime/hooks';
import { InternalPageSkeleton } from '@/app/components/PageSkeletons';
import { DesktopSidebar } from './DesktopSidebar';
import { NavSearch } from './NavSearch';
import { isNavItemActive } from './navigation';
import { useVisibleNavItems } from './useVisibleNavItems';
import { MobileBottomNav } from './MobileBottomNav';
import { MobileMoreSheet } from './MobileMoreSheet';
import { UserMenu } from './UserMenu';

/** Enlaces de la barra inferior móvil, en el orden del catálogo de navegación. */
const PRIMARY_MOBILE_PATHS = new Set([
  panelPath.root(),
  panelPath.conversations(),
  panelPath.orders(),
  panelPath.bookings(),
]);

const ROLE_LABEL_KEYS: Record<string, TranslationKey> = {
  owner: 'layout.roles.owner',
  admin: 'layout.roles.admin',
  agent: 'layout.roles.agent',
  manager: 'layout.roles.manager',
  viewer: 'layout.roles.viewer',
};

interface AppLayoutProps {
  children?: ReactNode;
}

export const AppLayout = ({ children }: AppLayoutProps) => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, user, clearPostAuthPath } = useAuth();
  const { isSidebarOpen, toggleSidebar } = useApp();
  const isDevEnvironment = useIsDevEnvironmentActive();
  const { isOffline } = useRouteFocusAndTitle();
  useRealtimeSync();
  const { status: subscriptionStatus, cancelAtPeriodEnd } = useTrial();
  const { status: realtimeStatus } = useRealtime();
  const maintenance = useMaintenance();

  const isRealtimeDown = realtimeStatus === 'disconnected' || realtimeStatus === 'reconnecting';
  const showsMaintenanceNotice = maintenance?.notice === true && !maintenance.active;
  const maintenanceWindow =
    maintenance?.startsAt && maintenance.endsAt
      ? `${formatDateTime(new Date(maintenance.startsAt), { dateStyle: 'medium', timeStyle: 'short' })} — ${formatDateTime(new Date(maintenance.endsAt), { dateStyle: 'medium', timeStyle: 'short' })}`
      : null;
  const showsTrialBanner =
    subscriptionStatus === 'past_due' ||
    subscriptionStatus === 'canceled' ||
    subscriptionStatus === 'trial_expired' ||
    subscriptionStatus === 'free' ||
    (subscriptionStatus === 'active' && cancelAtPeriodEnd);

  const scrollContainerRef = useRef<HTMLElement>(null);
  useHistoryScrollRestoration(scrollContainerRef);

  // Ya se llegó al panel: el destino «justo después de iniciar sesión» deja de aplicar.
  useEffect(() => {
    clearPostAuthPath();
  }, [clearPostAuthPath]);

  const [isMoreOpen, setIsMoreOpen] = useState(false);

  // eslint-disable-next-line i18next/no-literal-string -- identificador de rol (mínimo privilegio), no es texto visible
  const currentUserRole: string = user?.role ?? 'viewer';
  const roleLabelKey = ROLE_LABEL_KEYS[currentUserRole];
  const roleLabel = roleLabelKey ? t(roleLabelKey) : currentUserRole;
  const userName = user?.fullName || t('layout.userFallback');


  const isRoleAllowed = (allowedRoles?: string[]) => {
    if (!allowedRoles || allowedRoles.length === 0) return true;
    if (allowedRoles.includes(currentUserRole)) return true;
    if (currentUserRole === 'owner' && allowedRoles.includes('admin')) return true;
    if (currentUserRole === 'manager' && (allowedRoles.includes('agent') || allowedRoles.includes('admin'))) return true;
    return false;
  };

  const { items: filteredNavItems, isRestricted: isNavRestricted } = useVisibleNavItems(isRoleAllowed);

  // Prueba terminada o suscripción cancelada sin tiempo restante: el menú solo ofrece Plan,
  // así que cualquier otra ruta del panel lleva a Plan (incluida la vuelta tras iniciar sesión).
  const billingPath = panelPath.billing();
  const isBillingRoute =
    location.pathname === billingPath || location.pathname.startsWith(`${billingPath}/`);
  const canOpenPlan = filteredNavItems.some((item) => item.path === billingPath);

  if (isNavRestricted && canOpenPlan && !isBillingRoute) {
    return <Navigate to={billingPath} replace />;
  }

  const primaryMobileItems = isNavRestricted
    ? filteredNavItems
    : filteredNavItems.filter((item) => PRIMARY_MOBILE_PATHS.has(item.path));

  const secondaryMobileItems = filteredNavItems.filter(
    (item) => !primaryMobileItems.some((p) => p.path === item.path)
  );

  // La hoja «Más» es el marco de navegación móvil: siempre existe y su pie aloja la tarjeta de plan.
  const isMoreActive =
    isMoreOpen || secondaryMobileItems.some((item) => isNavItemActive(item.path, location.pathname));

  const handleLogout = async () => {
    setIsMoreOpen(false);
    await logout();
    navigate(authPath.login());
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[var(--color-surface-subtle)] text-[var(--color-text)]">
      {/* Accessible Skip to Content Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2.5 focus:bg-[var(--color-primary)] focus:text-[var(--color-primary-contrast)] focus:rounded-xl focus:font-bold focus:shadow-2xl focus:outline-none"
      >
        {t('layout.skipToContent')}
      </a>

      {/* Account Status & Offline Banners: un solo mensaje, por prioridad. */}
      <div className="w-full shrink-0 z-30">
        {isOffline ? (
          <NoticeBar
            tone="warning"
            role="alert"
            icon={<Icon name="WifiOff" size="sm" />}
            message={t('layout.offlineBanner')}
          />
        ) : showsMaintenanceNotice ? (
          <NoticeBar
            tone="warning"
            role="status"
            icon={<Icon name="Wrench" size="sm" />}
            message={maintenance?.message || (maintenanceWindow ? t('maintenance.notice', { window: maintenanceWindow }) : t('maintenance.noticeSoon'))}
            action={
              maintenance?.statusUrl ? (
                <TextLink href={maintenance.statusUrl} external tone="inherit" className="text-xs font-bold">
                  {t('maintenance.status')}
                </TextLink>
              ) : undefined
            }
          />
        ) : isRealtimeDown ? (
          <RealtimeStatusBanner />
        ) : showsTrialBanner ? (
          <TrialManagerBanner />
        ) : null}
      </div>

      <div className="flex flex-1 w-full min-h-0 overflow-hidden relative">
        {/* Sidebar (>= 1024px) */}
        <DesktopSidebar
          isOpen={isSidebarOpen}
          onToggle={toggleSidebar}
          pathname={location.pathname}
          isRoleAllowed={isRoleAllowed}
        />

        {/* Main Section */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Header Bar */}
          <header className="min-h-[64px] bg-[var(--color-surface)] border-b border-[var(--color-border)] px-4 py-2 sm:px-6 sm:py-0 lg:px-8 flex flex-wrap items-center justify-between gap-y-2 sm:h-16 sm:flex-nowrap sm:gap-y-0 shrink-0 sticky top-0 z-20 shadow-xs">
            {/* Mobile Brand / Desktop sin título duplicado: el h1 de la página es el título */}
            <div className="flex items-center lg:hidden">
              <BrandLogo variant="full" className="h-7 w-[108px] sm:h-8 sm:w-[132px]" alt={t('common.appName')} />
            </div>

            <BusinessSwitcher />

            {/* Header Right Actions: menú de cuenta (incluye el tema) */}
            <NavSearch items={filteredNavItems} className="order-3 w-full sm:order-2 sm:w-auto sm:min-w-0 sm:flex-1 sm:max-w-md" />

            <div className="order-2 ml-auto flex items-center gap-1 sm:order-3 sm:gap-3">
              <UserMenu
                userName={userName}
                fullName={user?.fullName}
                email={user?.email}
                roleLabel={roleLabel}
                canOpenPlan={canOpenPlan}
                isDevEnvironment={isDevEnvironment}
                onLogout={handleLogout}
              />
            </div>
          </header>

          {/* Main Content Area */}
          <main
            id="main-content"
            ref={scrollContainerRef}
            tabIndex={-1}
            className="min-w-0 flex-1 overflow-y-auto scroll-thin outline-none"
          >
            <div className={`${APP_CONTAINER_CLASSES} py-4 pb-24 sm:py-6 md:py-8 lg:pb-8`}>
              {/* Al cambiar de negocio la vista se remonta y vuelve a pedir sus datos. */}
              <Fragment key={user?.tenantId}>
                <Suspense fallback={<InternalPageSkeleton embedded />}>{children ?? <Outlet />}</Suspense>
              </Fragment>
            </div>
          </main>
        </div>
      </div>

      {/* Hoja «Más»: navegación secundaria; las acciones de cuenta viven en el menú del avatar. */}
      <MobileMoreSheet
        isOpen={isMoreOpen}
        onClose={() => setIsMoreOpen(false)}
        hasSubscription={Boolean(subscriptionStatus)}
        userName={userName}
        email={user?.email}
        roleLabel={roleLabel}
        items={secondaryMobileItems}
        pathname={location.pathname}
        isDevEnvironment={isDevEnvironment}
      />

      {/* Mobile Fixed Bottom Navigation Bar (< 1024px) */}
      <MobileBottomNav
        items={primaryMobileItems}
        pathname={location.pathname}
        isMoreActive={isMoreActive}
        onOpenMore={() => setIsMoreOpen(true)}
      />
    </div>
  );
};

interface AuthLayoutProps {
  children?: ReactNode;
}

export const AuthLayout = ({ children }: AuthLayoutProps) => {
  const { t } = useTranslation();
  useRouteFocusAndTitle();
  useHistoryScrollRestoration();

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--color-surface-subtle)] text-[var(--color-text)] safe-padding-bottom">
      <header className="flex justify-center px-4 py-8">
        <SmartLink to={panelPath.root()} className="flex items-center gap-3" aria-label={t('common.appName')}>
          <BrandLogo variant="full" className="h-12 w-[200px]" />
        </SmartLink>
      </header>
      <main className="flex w-full flex-1 justify-center overflow-y-auto px-4 pb-8">
        <div className="my-auto w-full max-w-md">{children ?? <Outlet />}</div>
      </main>
    </div>
  );
};

export const Layout = AppLayout;
