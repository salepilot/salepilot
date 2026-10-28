import { useState, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { SmartLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import {
  LayoutDashboard,
  MessageSquareText,
  ShoppingBag,
  Users,
  Bot,
  Settings,
  CreditCard,
  HelpCircle,
  Activity,
  Menu,
  LogOut,
  Palette,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  WifiOff,
  UserCheck,
  Store,
  Package,
} from 'lucide-react';
import { useTheme } from '@/shared/theme';
import { TrialManagerBanner, Sheet, Button, Avatar } from '@/shared/ui';
import { useAuth } from '@/features/auth';
import { useApp } from '@/app/providers/AppContext';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { RealtimeStatusBanner } from '@/shared/realtime';
import { useRealtimeSync } from '@/shared/realtime/hooks';

interface NavItem {
  path: string;
  labelKey: TranslationKey;
  icon: React.ElementType;
  roles?: string[]; // Allowed roles (if omitted, accessible by all)
}

const PRIMARY_MOBILE_NAV: NavItem[] = [
  { path: '/', labelKey: 'layout.nav.home', icon: LayoutDashboard },
  { path: '/conversations', labelKey: 'layout.nav.chats', icon: MessageSquareText },
  { path: '/orders', labelKey: 'layout.nav.orders', icon: ShoppingBag },
];

const ALL_SIDEBAR_NAV: NavItem[] = [
  { path: '/', labelKey: 'layout.nav.home', icon: LayoutDashboard },
  { path: '/conversations', labelKey: 'layout.nav.chats', icon: MessageSquareText },
  { path: '/orders', labelKey: 'layout.nav.orders', icon: ShoppingBag },
  { path: '/catalog', labelKey: 'layout.nav.catalog', icon: Package },
  { path: '/contacts', labelKey: 'layout.nav.contacts', icon: Users },
  { path: '/bot', labelKey: 'layout.nav.bot', icon: Bot, roles: ['owner', 'admin'] },
  { path: '/channels', labelKey: 'layout.nav.channels', icon: Settings, roles: ['owner', 'admin'] },
  { path: '/team', labelKey: 'layout.nav.team', icon: UserCheck, roles: ['owner', 'admin'] },
  { path: '/store-settings', labelKey: 'layout.nav.store', icon: Store, roles: ['owner', 'admin', 'viewer'] },
  { path: '/billing', labelKey: 'layout.nav.plan', icon: CreditCard, roles: ['owner', 'admin'] },
  { path: '/help', labelKey: 'layout.nav.help', icon: HelpCircle },
  { path: '/health', labelKey: 'layout.nav.status', icon: Activity, roles: ['owner', 'admin'] },
  ...(import.meta.env.DEV ? [{ path: '/ui', labelKey: 'layout.nav.designSystem' as const, icon: Palette }] : []),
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
  const { themeMode, resolvedTheme, setThemeMode } = useTheme();
  const { logout, user } = useAuth();
  const { isSidebarOpen, toggleSidebar } = useApp();
  const { isOffline } = useRouteFocusAndTitle();
  useRealtimeSync();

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

  const filteredNavItems = ALL_SIDEBAR_NAV.filter((item) => isRoleAllowed(item.roles));

  const secondaryMobileItems = filteredNavItems.filter(
    (item) => !PRIMARY_MOBILE_NAV.some((p) => p.path === item.path)
  );

  const handleLogout = async () => {
    setIsMoreOpen(false);
    setIsUserMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const getPageTitle = (path: string) => {
    const match = ALL_SIDEBAR_NAV.find((item) => item.path === path || (item.path !== '/' && path.startsWith(item.path)));
    return t(match ? match.labelKey : 'layout.nav.home');
  };

  return (
    <div className="flex flex-col min-h-[100dvh] bg-[var(--color-surface-subtle)] text-[var(--color-text)]">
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
            <WifiOff size={16} aria-hidden="true" />
            <span>{t('layout.offlineBanner')}</span>
          </div>
        )}
        <RealtimeStatusBanner />
        <TrialManagerBanner />
      </div>

      <div className="flex flex-1 w-full min-h-0 relative">
        {/* Desktop Sidebar (>= 1024px) */}
        <aside
          aria-label={t('layout.sidebarLabel')}
          className={`hidden lg:flex flex-col bg-[var(--color-surface)] border-r border-[var(--color-border)] transition-all duration-300 z-20 shrink-0 ${
            isSidebarOpen ? 'w-64' : 'w-20'
          }`}
        >
          {/* Sidebar Header */}
          <div className="h-16 px-4 border-b border-[var(--color-border)] flex items-center justify-between">
            <SmartLink to="/" className="flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 rounded-xl bg-[var(--color-primary)] text-[var(--color-primary-contrast)] font-black flex items-center justify-center shrink-0 shadow-md">
                {t('layout.brandInitials')}
              </div>
              {isSidebarOpen && (
                <div className="min-w-0">
                  <span className="font-extrabold text-base tracking-tight text-[var(--color-text)] block truncate">
                    {t('common.appName')}
                  </span>
                  <span className="text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider block truncate">
                    {t('layout.brandTagline')}
                  </span>
                </div>
              )}
            </SmartLink>

            <button
              onClick={toggleSidebar}
              aria-label={isSidebarOpen ? t('layout.collapseSidebar') : t('layout.expandSidebar')}
              className="p-2 rounded-xl hover:bg-[var(--color-surface-hover)] text-[var(--color-text-muted)] transition-colors"
            >
              {isSidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
            </button>
          </div>

          {/* User Role Badge in Sidebar */}
          {isSidebarOpen && (
            <div className="mx-3 mt-3 p-2.5 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--color-text-muted)]">{t('layout.activeRole')}</span>
              <span className="px-2 py-0.5 bg-[var(--color-primary-light)] text-[var(--color-primary)] font-bold text-[11px] rounded-full">
                {roleLabel}
              </span>
            </div>
          )}

          {/* Sidebar Navigation Items */}
          <nav aria-label={t('layout.desktopNavLabel')} className="flex-1 overflow-y-auto p-3 space-y-1">
            {filteredNavItems.map((item) => {
              const isActive = item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path);
              return (
                <SmartLink
                  key={item.path}
                  to={item.path}
                  title={!isSidebarOpen ? t(item.labelKey) : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all min-h-[44px] ${
                    isActive
                      ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)] font-bold shadow-sm'
                      : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]'
                  }`}
                >
                  <item.icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-white' : 'text-[var(--color-text-muted)]'}`} />
                  {isSidebarOpen && <span className="truncate">{t(item.labelKey)}</span>}
                </SmartLink>
              );
            })}
          </nav>

          {/* Sidebar Footer Logout */}
          <div className="p-3 border-t border-[var(--color-border)]">
            <button
              onClick={handleLogout}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors min-h-[44px] ${
                !isSidebarOpen ? 'justify-center' : ''
              }`}
              title={t('layout.logout')}
            >
              <LogOut className="w-5 h-5 shrink-0" />
              {isSidebarOpen && <span>{t('layout.logout')}</span>}
            </button>
          </div>
        </aside>

        {/* Main Section */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Header Bar */}
          <header className="h-16 bg-[var(--color-surface)] border-b border-[var(--color-border)] px-4 sm:px-6 flex items-center justify-between shrink-0 sticky top-0 z-20 shadow-xs">
            {/* Mobile Brand / Desktop Title */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[var(--color-primary)] text-[var(--color-primary-contrast)] font-black flex items-center justify-center text-sm shadow-xs">
                  {t('layout.brandInitials')}
                </div>
                <span className="font-extrabold text-sm text-[var(--color-text)] truncate">
                  {t('common.appName')}
                </span>
              </div>

              <div className="hidden lg:block min-w-0">
                <h2 className="text-base font-extrabold text-[var(--color-text)] truncate">
                  {getPageTitle(location.pathname)}
                </h2>
              </div>
            </div>

            {/* Header Right Actions: Theme Selector & User Menu */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Theme Toggle Button */}
              <button
                onClick={toggleTheme}
                aria-label={resolvedTheme === 'light' ? t('layout.themeToDark') : t('layout.themeToLight')}
                aria-pressed={resolvedTheme === 'dark'}
                className="p-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                {resolvedTheme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              </button>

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
                      to="/billing"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
                    >
                      <CreditCard size={16} className="text-[var(--color-text-muted)]" />
                      <span>{t('layout.planAndBilling')}</span>
                    </SmartLink>

                    <SmartLink
                      to="/help"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
                    >
                      <HelpCircle size={16} className="text-[var(--color-text-muted)]" />
                      <span>{t('layout.helpCenter')}</span>
                    </SmartLink>

                    <div className="pt-1 border-t border-[var(--color-border)] mt-1">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-colors"
                      >
                        <LogOut size={16} />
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
            tabIndex={-1}
            className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-[var(--container-max-width)] mx-auto w-full pb-24 lg:pb-8 outline-none"
          >
            {children ?? <Outlet />}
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
                  <item.icon className="w-5 h-5 shrink-0 text-[var(--color-text-muted)]" />
                  <span className="text-xs font-semibold truncate">{t(item.labelKey)}</span>
                </SmartLink>
              );
            })}
          </div>

          {/* Logout Action */}
          <div className="pt-2 border-t border-[var(--color-border)]">
            <Button fullWidth variant="danger" size="md" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-1.5" />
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
        {PRIMARY_MOBILE_NAV.map((item) => {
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
              <item.icon className="w-5 h-5" />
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
          <Menu className="w-5 h-5" />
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

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--color-surface-subtle)] text-[var(--color-text)]">
      <header className="flex justify-center px-4 py-8">
        <SmartLink to="/" className="flex items-center gap-3" aria-label={t('common.appName')}>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)] font-black text-[var(--color-primary-contrast)]">
            {t('layout.brandInitials')}
          </span>
          <span className="text-xl font-extrabold tracking-tight">{t('common.appName')}</span>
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
