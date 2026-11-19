import { Fragment, Suspense, useState, useRef, useEffect } from 'react';
import { authPath, panelPath, useHistoryScrollRestoration } from '@/shared/navigation';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo, SmartLink } from '@/shared/ui';
import { APP_CONTAINER_CLASSES } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { useIsDevEnvironmentActive } from '@/shared/config/devEnvironment';
import { requestDevPanelToggle } from '@/shared/config/devPanel';
import type { TranslationKey } from '@/shared/i18n/types';
import { useTheme, type ThemeMode } from '@/shared/theme';
import { TrialManagerBanner, TrialStatus, Sheet, Avatar, Icon, NoticeBar, TextLink } from '@/shared/ui';
import { useTrial } from '@/shared/entitlements';
import { BusinessSwitcher, useAuth } from '@/features/auth';
import { SetupGuideMenuLink } from '@/features/onboarding';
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

/** El tema tiene tres estados; alternar solo claro/oscuro perdería «Automático». */
const THEME_OPTIONS: { value: ThemeMode; labelKey: TranslationKey }[] = [
  { value: 'light', labelKey: 'layout.themeLight' },
  { value: 'dark', labelKey: 'layout.themeDark' },
  { value: 'auto', labelKey: 'layout.themeAuto' },
];

interface AppLayoutProps {
  children?: ReactNode;
}

export const AppLayout = ({ children }: AppLayoutProps) => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { themeMode, setThemeMode } = useTheme();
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
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line i18next/no-literal-string -- identificador de rol (mínimo privilegio), no es texto visible
  const currentUserRole: string = user?.role ?? 'viewer';
  const roleLabelKey = ROLE_LABEL_KEYS[currentUserRole];
  const roleLabel = roleLabelKey ? t(roleLabelKey) : currentUserRole;
  const userName = user?.fullName || t('layout.userFallback');

  // Close user dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Divulgación del menú: al salir con el teclado, se cierra.
  useEffect(() => {
    const node = userMenuRef.current;
    if (!node) return undefined;
    const handleFocusOut = (event: FocusEvent) => {
      if (!node.contains(event.relatedTarget as Node | null)) setIsUserMenuOpen(false);
    };
    node.addEventListener('focusout', handleFocusOut);
    return () => node.removeEventListener('focusout', handleFocusOut);
  }, []);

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
    setIsUserMenuOpen(false);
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
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  aria-expanded={isUserMenuOpen}
                  aria-controls="user-menu"
                  aria-label={`${userName}. ${t('layout.userMenu')}`}
                  className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[var(--color-surface-hover)] transition-colors bg-[var(--color-surface)]"
                >
                  <Avatar name={userName} size="sm" />
                  <div className="hidden lg:block text-left min-w-0 pr-1">
                    <p className="text-xs font-bold text-[var(--color-text)] truncate max-w-[120px]">
                      {userName}
                    </p>
                    <p className="text-[10px] font-semibold text-[var(--color-primary)] capitalize">
                      {roleLabel}
                    </p>
                  </div>
                </button>

                {/* User Dropdown */}
                {isUserMenuOpen && (
                  <div id="user-menu" className="absolute right-0 mt-2 w-56 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl shadow-xl p-2 z-50 space-y-1">
                    <div className="p-2.5 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] mb-1">
                      <p className="text-xs font-bold text-[var(--color-text)] truncate">{user?.fullName}</p>
                      <p className="text-[11px] text-[var(--color-text-muted)] truncate">{user?.email}</p>
                    </div>

                    {/* Tres estados: claro, oscuro y automático (sistema). */}
                    <div className="px-1 pb-1">
                      <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                        {t('layout.theme')}
                      </p>
                      <div
                        role="group"
                        aria-label={t('layout.theme')}
                        className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-1"
                      >
                        {THEME_OPTIONS.map((option) => {
                          const isSelected = themeMode === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => setThemeMode(option.value)}
                              className={`min-h-11 rounded-lg px-1 text-[11px] font-semibold transition-colors ${
                                isSelected
                                  ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
                                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                              }`}
                            >
                              {t(option.labelKey)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {canOpenPlan && (
                      <SmartLink
                        to={panelPath.billing()}
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
                      >
                        <Icon name="CreditCard" size="sm" variant="muted" />
                        <span>{t('layout.planAndBilling')}</span>
                      </SmartLink>
                    )}

                    <SetupGuideMenuLink
                      onNavigate={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
                    />

                    <SmartLink
                      to={panelPath.accessMethods()}
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
                    >
                      <Icon name="KeyRound" size="sm" variant="muted" />
                      <span>{t('layout.accessMethods')}</span>
                    </SmartLink>

                    <SmartLink
                      to={panelPath.help()}
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
                    >
                      <Icon name="CircleQuestionMark" size="sm" variant="muted" />
                      <span>{t('layout.helpCenter')}</span>
                    </SmartLink>

                    {isDevEnvironment && (
                      <SmartLink
                        to={panelPath.designSystem()}
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
                      >
                        <Icon name="Palette" size="sm" variant="muted" />
                        <span className="min-w-0 flex-1 truncate">{t('layout.nav.designSystem')}</span>
                      </SmartLink>
                    )}

                    <div className="pt-1 border-t border-[var(--color-border)] mt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-[var(--color-danger-text)] hover:bg-[var(--color-danger-bg)] rounded-xl transition-colors"
                      >
                        <Icon name="LogOut" size="sm" />
                        <span>{t('layout.logout')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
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
      <Sheet
        isOpen={isMoreOpen}
        onClose={() => setIsMoreOpen(false)}
        title={t('layout.moreOptions')}
        ariaLabel={t('layout.moreOptions')}
        {...(subscriptionStatus ? { footer: <TrialStatus /> } : {})}
      >
        <div className="space-y-4 pt-1">
          {/* Identidad y rol: en móvil el nombre no cabe en la cabecera. */}
          <div className="p-3.5 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)] flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={userName} size="md" />
              <div className="min-w-0">
                <p className="font-bold text-sm text-[var(--color-text)] truncate">{userName}</p>
                <p className="text-xs text-[var(--color-text-muted)] truncate">{user?.email}</p>
              </div>
            </div>
            <span className="px-2.5 py-1 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-full text-xs font-bold shrink-0">
              {roleLabel}
            </span>
          </div>

          {/* Navegación secundaria: lo que no cabe en la barra inferior. */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            {secondaryMobileItems.map((item) => {
              const isActive = isNavItemActive(item.path, location.pathname);
              return (
                <SmartLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMoreOpen(false)}
                  className={`flex items-center gap-3 p-3 rounded-xl border transition-colors min-h-[44px] ${
                    isActive
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-semibold'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
                  }`}
                >
                  <Icon name={item.icon} size="md" variant="muted" className="shrink-0" />
                  <span className="text-xs font-semibold truncate">{t(item.labelKey)}</span>
                </SmartLink>
              );
            })}
          </div>

          {isDevEnvironment && (
            <button
              type="button"
              onClick={() => {
                setIsMoreOpen(false);
                requestDevPanelToggle();
              }}
              className="flex w-full items-center gap-3 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors min-h-[44px] text-xs font-semibold"
            >
              <Icon name="Cog" size="md" variant="muted" className="shrink-0" />
              <span className="truncate">{t('layout.badge.devPanel')}</span>
            </button>
          )}
        </div>
      </Sheet>

      {/* Mobile Fixed Bottom Navigation Bar (< 1024px) */}
      <nav
        aria-label={t('layout.mobileNavLabel')}
        className="lg:hidden fixed bottom-0 left-0 right-0 bg-[var(--color-surface)] border-t border-[var(--color-border)] flex justify-around p-2 z-[var(--z-sticky)] shadow-lg safe-padding-bottom"
      >
        {primaryMobileItems.map((item) => {
          const isActive = isNavItemActive(item.path, location.pathname);
          return (
            <SmartLink
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-3 py-1 rounded-xl transition-colors ${
                isActive
                  ? 'text-[var(--color-primary)] font-extrabold'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-primary)]'
              }`}
            >
              <Icon name={item.icon} size="md" />
              <span className="text-[11px] leading-none">{t(item.labelKey)}</span>
            </SmartLink>
          );
        })}

        <button
          type="button"
          onClick={() => setIsMoreOpen(true)}
          className={`flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-3 py-1 rounded-xl transition-colors ${
            isMoreActive
              ? 'text-[var(--color-primary)] font-extrabold'
              : 'text-[var(--color-text-muted)] hover:text-[var(--color-primary)]'
          }`}
        >
          <Icon name="Menu" size="md" />
          <span className="text-[11px] leading-none">{t('layout.more')}</span>
        </button>
      </nav>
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
