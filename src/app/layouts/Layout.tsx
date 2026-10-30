import { Fragment, useState, useRef, useEffect } from 'react';
import { authPath, panelPath, useHistoryScrollRestoration } from '@/shared/navigation';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo, SmartLink } from '@/shared/ui';
import { APP_CONTAINER_CLASSES } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { isDevelopmentMode } from '@/shared/config/env';
import { hideDevPanelTrigger, requestDevPanelToggle } from '@/shared/config/devPanel';
import type { TranslationKey } from '@/shared/i18n/types';
import { useTheme } from '@/shared/theme';
import { TrialManagerBanner, TrialStatus, Sheet, Button, Avatar, Icon, IconButton } from '@/shared/ui';
import { BusinessSwitcher, useAuth } from '@/features/auth';
import { SetupGuideMenuLink, SetupProgressBanner } from '@/features/onboarding';
import { useApp } from '@/app/providers/AppContext';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { RealtimeStatusBanner } from '@/shared/realtime';
import { useRealtimeSync } from '@/shared/realtime/hooks';
import { DesktopSidebar } from './DesktopSidebar';
import { ALL_NAV_ITEMS, type NavItem } from './navigation';
import { useVisibleNavItems } from './useVisibleNavItems';

const PRIMARY_MOBILE_NAV: NavItem[] = [
  { path: panelPath.root(), labelKey: 'layout.nav.home', icon: 'LayoutDashboard', group: 'operation' },
  { path: panelPath.conversations(), labelKey: 'layout.nav.chats', icon: 'MessageSquareText', group: 'operation' },
  { path: panelPath.orders(), labelKey: 'layout.nav.orders', icon: 'ShoppingBag', group: 'operation' },
];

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
  const { resolvedTheme, setThemeMode } = useTheme();
  const { logout, user, clearPostAuthPath } = useAuth();
  const { isSidebarOpen, toggleSidebar } = useApp();
  const { isOffline } = useRouteFocusAndTitle();
  useRealtimeSync();

  const scrollContainerRef = useRef<HTMLElement>(null);
  useHistoryScrollRestoration(scrollContainerRef);

  // Ya se llegó al panel: el destino «justo después de iniciar sesión» deja de aplicar.
  useEffect(() => {
    clearPostAuthPath();
  }, [clearPostAuthPath]);

  // El disparador flotante del panel de desarrollo (otra raíz de React) se aparta del menú lateral en escritorio.
  /* eslint-disable i18next/no-literal-string -- nombre de variable CSS y medidas, no es texto visible */
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--app-sidebar-width', isSidebarOpen ? '16rem' : '5rem');
    return () => {
      root.style.removeProperty('--app-sidebar-width');
    };
  }, [isSidebarOpen]);
  /* eslint-enable i18next/no-literal-string */

  // El panel tiene menú: la entrada «Panel de desarrollo» vive ahí y el disparador flotante se oculta.
  useEffect(() => (isDevelopmentMode ? hideDevPanelTrigger() : undefined), []);

  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line i18next/no-literal-string -- identificador de rol (mínimo privilegio), no es texto visible
  const currentUserRole: string = user?.role ?? 'viewer';
  const roleLabelKey = ROLE_LABEL_KEYS[currentUserRole];
  const roleLabel = roleLabelKey ? t(roleLabelKey) : currentUserRole;
  const userName = user?.fullName || t('layout.userFallback');

  const toggleTheme = () => {
    setThemeMode(resolvedTheme === 'light' ? 'dark' : 'light');
  };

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

  const primaryMobileItems = isNavRestricted ? filteredNavItems : PRIMARY_MOBILE_NAV;

  const secondaryMobileItems = filteredNavItems.filter(
    (item) => !primaryMobileItems.some((p) => p.path === item.path)
  );

  const handleLogout = async () => {
    setIsMoreOpen(false);
    setIsUserMenuOpen(false);
    await logout();
    navigate(authPath.login());
  };

  const getPageTitle = (path: string) => {
    const match = ALL_NAV_ITEMS.find((item) => item.path === path || (item.path !== '/' && path.startsWith(item.path)));
    return t(match ? match.labelKey : 'layout.nav.home');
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

      {/* Account Status & Offline Banners (Reserved Top Banner Slot) */}
      <div className="w-full shrink-0 z-30">
        {isOffline && (
          <div
            role="alert"
            className="bg-amber-700 text-white px-4 py-2 text-xs font-bold text-center flex items-center justify-center gap-2"
          >
            <Icon name="WifiOff" size="sm" />
            <span>{t('layout.offlineBanner')}</span>
          </div>
        )}
        <RealtimeStatusBanner />
        <TrialManagerBanner />
        <SetupProgressBanner />
      </div>

      <div className="flex flex-1 w-full min-h-0 overflow-hidden relative">
        {/* Desktop Sidebar (>= 1024px) */}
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
            {/* Mobile Brand / Desktop Title */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden flex items-center gap-1.5 min-[400px]:gap-2">
                <BrandLogo variant="full" className="h-7 w-[108px] min-[400px]:h-8 min-[400px]:w-[132px]" alt={t('common.appName')} />
                <TrialStatus variant="pill" />
              </div>

              <div className="hidden lg:block min-w-0">
                <h2 className="text-base font-extrabold text-[var(--color-text)] truncate">
                  {getPageTitle(location.pathname)}
                </h2>
              </div>
            </div>

            <BusinessSwitcher />

            {/* El disparador del panel de escenarios del mock es flotante (ver `mocks/panel/DevPanel`). */}

            {/* Header Right Actions: Theme Selector & User Menu */}
            <div className="order-2 flex items-center gap-1 min-[400px]:gap-2 sm:order-3 sm:gap-3">
              {/* Theme Toggle Button */}
              <IconButton
                onClick={toggleTheme}
                aria-label={resolvedTheme === 'light' ? t('layout.themeToDark') : t('layout.themeToLight')}
                title={resolvedTheme === 'light' ? t('layout.themeToDark') : t('layout.themeToLight')}
                aria-pressed={resolvedTheme === 'dark'}
                variant="outline"
              >
                <Icon name={resolvedTheme === 'light' ? 'Moon' : 'Sun'} size="sm" />
              </IconButton>

              {/* Desktop User Dropdown Menu */}
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  aria-expanded={isUserMenuOpen}
                  aria-label={t('layout.userMenu')}
                  aria-haspopup="true"
                  className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[var(--color-surface-hover)] transition-colors border border-[var(--color-border)] bg-[var(--color-surface)]"
                >
                  <Avatar name={userName} size="sm" />
                  <div className="hidden sm:block text-left min-w-0 pr-1">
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
                  <div className="absolute right-0 mt-2 w-56 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl shadow-xl p-2 z-50 space-y-1">
                    <div className="p-2.5 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] mb-1">
                      <p className="text-xs font-bold text-[var(--color-text)] truncate">{user?.fullName}</p>
                      <p className="text-[11px] text-[var(--color-text-muted)] truncate">{user?.email}</p>
                    </div>

                    <SmartLink
                      to={panelPath.billing()}
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
                    >
                      <Icon name="CreditCard" size="sm" variant="muted" />
                      <span>{t('layout.planAndBilling')}</span>
                    </SmartLink>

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

                    {isDevelopmentMode && (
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
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-colors"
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
            <div className={`${APP_CONTAINER_CLASSES} py-4 pb-24 sm:py-6 sm:pb-24 lg:py-8 lg:pb-8`}>
              {/* Al cambiar de negocio la vista se remonta y vuelve a pedir sus datos. */}
              <Fragment key={user?.tenantId}>{children ?? <Outlet />}</Fragment>
            </div>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Sheet (Más Opciones) */}
      <Sheet
        isOpen={isMoreOpen}
        onClose={() => setIsMoreOpen(false)}
        title={t('layout.moreOptions')}
      >
        <div className="space-y-4 pt-1">
          {/* User Profile Card inside Mobile Sheet */}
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

          {/* Mobile Secondary Navigation Options */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            {secondaryMobileItems.map((item) => {
              const isActive = item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path);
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

          {isDevelopmentMode && (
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

          <SetupGuideMenuLink
            onNavigate={() => setIsMoreOpen(false)}
            className="flex items-center gap-3 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors min-h-[44px] text-xs font-semibold"
          />

          <SmartLink
            to={panelPath.accessMethods()}
            onClick={() => setIsMoreOpen(false)}
            className="flex items-center gap-3 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors min-h-[44px]"
          >
            <Icon name="KeyRound" size="md" variant="muted" className="shrink-0" />
            <span className="text-xs font-semibold truncate">{t('layout.accessMethods')}</span>
          </SmartLink>

          {/* Logout Action */}
          <div className="pt-2 border-t border-[var(--color-border)]">
            <Button fullWidth variant="danger" size="md" onClick={handleLogout}>
              <Icon name="LogOut" size="sm" className="mr-1.5" />
              <span>{t('layout.logout')}</span>
            </Button>
          </div>
        </div>
      </Sheet>

      {/* Mobile Fixed Bottom Navigation Bar (< 1024px) */}
      <nav
        aria-label={t('layout.mobileNavLabel')}
        className="lg:hidden fixed bottom-0 left-0 right-0 bg-[var(--color-surface)] border-t border-[var(--color-border)] flex justify-around p-2 z-[var(--z-sticky)] shadow-lg safe-padding-bottom"
      >
        {primaryMobileItems.map((item) => {
          const isActive = item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path);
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
          onClick={() => setIsMoreOpen(true)}
          className={`flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-3 py-1 rounded-xl transition-colors ${
            isMoreOpen || secondaryMobileItems.some((i) => location.pathname.startsWith(i.path))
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
    <div className="flex min-h-[100dvh] flex-col bg-[var(--color-surface-subtle)] text-[var(--color-text)]">
      <header className="flex justify-center px-4 py-8">
        <SmartLink to={panelPath.root()} className="flex items-center gap-3" aria-label={t('common.appName')}>
          <BrandLogo variant="full" className="h-12 w-[200px]" />
        </SmartLink>
      </header>
      <main className="flex w-full flex-1 items-start justify-center px-4 pb-8">
        <div className="w-full max-w-[480px]">
          {children ?? <Outlet />}
        </div>
      </main>
    </div>
  );
};

export const Layout = AppLayout;
