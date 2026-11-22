import { useEffect, useId, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { landingAuthUrl } from './landingAuthUrl';
import { useTheme } from '@/shared/theme';
import { BrandLogo, Icon, IconButton, LinkButton } from '@/shared/ui';
import { LANDING_NAV_ITEMS } from './landingSections.constants';

/** Ancho desde el que el menú móvil deja de existir (`lg`). */
const DESKTOP_QUERY = '(min-width: 1024px)';

export const LandingHeader = () => {
  const { t } = useTranslation();
  const { resolvedTheme, setThemeMode } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const loginUrl = landingAuthUrl.login();
  const signupUrl = landingAuthUrl.signup();
  const menuId = useId();
  const menuButtonId = useId();

  const toggleTheme = () => {
    setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const closeMobileMenu = () => setMobileMenuOpen(false);

  // Con el menú abierto: Escape lo cierra y devuelve el foco al botón; al llegar a `lg` el menú ya no existe.
  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMobileMenuOpen(false);
      document.getElementById(menuButtonId)?.focus();
    };
    const desktopQuery = window.matchMedia(DESKTOP_QUERY);
    const handleDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    desktopQuery.addEventListener('change', handleDesktop);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      desktopQuery.removeEventListener('change', handleDesktop);
    };
  }, [mobileMenuOpen, menuButtonId]);

  return (
    <>
      {/* Top Banner Announcement */}
      <div className="bg-[var(--color-primary)] px-4 py-2 text-center text-xs font-semibold text-[var(--color-primary-contrast)] sm:text-sm">
        {t('marketing.announcement')}
      </div>

      {/* Header following Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 xl:gap-8 lg:px-8">
          {/* Zone 1: Single element Brand Wordmark */}
          <a
            href="/"
            aria-label={t('common.appName')}
            className="flex items-center gap-2 rounded-lg text-lg font-extrabold tracking-tight text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] whitespace-nowrap shrink-0"
          >
            <BrandLogo variant="full" className="h-8 w-[132px] sm:h-9 sm:w-[152px]" />
          </a>

          {/* Zone 2: concise single-line navigation, in the same order as the sections */}
          <nav
            aria-label={t('marketing.navLabel')}
            className="hidden items-center gap-4 text-sm font-medium text-[var(--color-text-muted)] lg:flex xl:gap-6"
          >
            {LANDING_NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] whitespace-nowrap shrink-0"
              >
                {t(item.labelKey)}
              </a>
            ))}
          </nav>

          {/* Zone 3: Single primary action & utility controls */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Theme Toggle Button */}
            <IconButton
              variant="outline"
              onClick={toggleTheme}
              aria-label={resolvedTheme === 'dark' ? t('marketing.themeToggleLight') : t('marketing.themeToggleDark')}
              title={resolvedTheme === 'dark' ? t('marketing.themeToggleLight') : t('marketing.themeToggleDark')}
            >
              {resolvedTheme === 'dark' ? (
                <Icon name="Sun" className="text-[var(--color-warning-text)]" />
              ) : (
                <Icon name="Moon" className="text-[var(--color-text-muted)]" />
              )}
            </IconButton>

            {/* Login Link */}
            <LinkButton
              to={loginUrl}
              variant="ghost"
              className="max-sm:hidden lg:max-xl:hidden"
            >
              {t('marketing.logIn')}
            </LinkButton>

            {/* Create Account Primary CTA */}
            <LinkButton
              to={signupUrl}
              size="md"
              className="max-sm:hidden px-4 sm:px-5"
            >
              {t('marketing.createAccount')}
            </LinkButton>

            {/* Mobile Menu Trigger */}
            <IconButton
              variant="outline"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              id={menuButtonId}
              aria-expanded={mobileMenuOpen}
              aria-controls={menuId}
              aria-label={mobileMenuOpen ? t('marketing.mobileMenuClose') : t('marketing.mobileMenuOpen')}
              title={mobileMenuOpen ? t('marketing.mobileMenuClose') : t('marketing.mobileMenuOpen')}
              className="lg:hidden"
            >
              {mobileMenuOpen ? <Icon name="X" /> : <Icon name="Menu" />}
            </IconButton>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div id={menuId} className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-5 shadow-xl lg:hidden animate-fade-in">
            <nav className="flex flex-col gap-3 font-medium text-[var(--color-text)]">
              {LANDING_NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={closeMobileMenu}
                  className="flex min-h-11 items-center rounded-lg px-3 py-2 text-sm hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-primary)]"
                >
                  {t(item.labelKey)}
                </a>
              ))}

              <div className="my-2 border-t border-[var(--color-border)] pt-3 flex flex-col gap-2.5">
                <LinkButton to={loginUrl} variant="outline" fullWidth onClick={closeMobileMenu}>
                  {t('marketing.logIn')}
                </LinkButton>
                <LinkButton to={signupUrl} fullWidth onClick={closeMobileMenu}>
                  {t('marketing.createAccount')}
                </LinkButton>
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  );
};
