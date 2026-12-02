import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { panelOrigin } from '@/shared/navigation';
import { useTheme } from '@/shared/theme';
import { BrandLogo, Icon, IconButton, LinkButton } from '@/shared/ui';
import { BannerLine, useLandingBanners } from '@/shared/marketing';
import { LANDING_NAV_ITEMS } from './landingSections.constants';

export const LandingHeader = () => {
  const { t } = useTranslation();
  const { resolvedTheme, setThemeMode } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const appUrl = panelOrigin();
  const announcements = useLandingBanners('top_bar');

  const toggleTheme = () => {
    setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <>
      {/* Top Banner Announcement */}
      {/* La franja la administra el Control Plane (Avisos). Sin respuesta del servidor se muestra el texto fijo; con respuesta
          y sin aviso vigente, no hay franja. */}
      {announcements.isError ? (
        <div className="bg-[var(--color-primary)] px-4 py-2 text-center text-xs font-semibold text-[var(--color-primary-contrast)] sm:text-sm">
          {t('marketing.announcement')}
        </div>
      ) : (
        announcements.data?.slice(0, 1).map((banner) => <BannerLine key={banner.id} banner={banner} />)
      )}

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
              to={`${appUrl}/login`}
              variant="ghost"
              className="max-sm:hidden lg:max-xl:hidden"
            >
              {t('marketing.logIn')}
            </LinkButton>

            {/* Create Account Primary CTA */}
            <LinkButton
              to={`${appUrl}/signup`}
              size="md"
              className="max-[419px]:hidden px-4 sm:px-5"
            >
              {t('marketing.createAccount')}
            </LinkButton>

            {/* Mobile Menu Trigger */}
            <IconButton
              variant="outline"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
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
          <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-5 shadow-xl lg:hidden animate-fade-in">
            <nav className="flex flex-col gap-3 font-medium text-[var(--color-text)]">
              {LANDING_NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={closeMobileMenu}
                  className="touch-target flex items-center rounded-lg px-3 py-2 text-sm hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-primary)]"
                >
                  {t(item.labelKey)}
                </a>
              ))}

              <div className="my-2 border-t border-[var(--color-border)] pt-3 flex flex-col gap-2.5">
                <LinkButton to={`${appUrl}/login`} variant="outline" fullWidth onClick={closeMobileMenu}>
                  {t('marketing.logIn')}
                </LinkButton>
                <LinkButton to={`${appUrl}/signup`} fullWidth onClick={closeMobileMenu}>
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
