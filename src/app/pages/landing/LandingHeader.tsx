import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Icon } from '@/shared/ui';
import { panelOrigin } from '@/shared/navigation';
import { useTheme } from '@/shared/theme';
import { BrandLogo } from '@/shared/ui';

export const LandingHeader = () => {
  const { t } = useTranslation();
  const { resolvedTheme, setThemeMode } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const appUrl = panelOrigin();

  const toggleTheme = () => {
    setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <>
      {/* Top Banner Announcement */}
      <div className="bg-[var(--color-primary)] px-4 py-2 text-center text-xs font-semibold text-[var(--color-primary-contrast)] sm:text-sm">
        {t('marketing.announcement')}
      </div>

      {/* Header following Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single element Brand Wordmark */}
          <a
            href="#"
            aria-label={t('common.appName')}
            className="flex items-center gap-2 rounded-lg text-lg font-extrabold tracking-tight text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] whitespace-nowrap shrink-0"
          >
            <BrandLogo variant="full" className="h-9 w-[152px]" />
          </a>

          {/* Zone 2: 4-5 concise single-line text navigation links */}
          <nav aria-label={t('marketing.navLabel')} className="hidden items-center gap-6 text-sm font-medium text-[var(--color-text-muted)] lg:flex">
            <a
              href="#platform"
              className="transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] whitespace-nowrap shrink-0"
            >
              {t('marketing.navPlatform')}
            </a>
            <a
              href="#metrics"
              className="transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] whitespace-nowrap shrink-0"
            >
              {t('marketing.navMetrics')}
            </a>
            <a
              href="#how-it-works"
              className="transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] whitespace-nowrap shrink-0"
            >
              {t('marketing.navHowItWorks')}
            </a>
            <a
              href="#calculator"
              className="transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] whitespace-nowrap shrink-0"
            >
              {t('marketing.navCalculator')}
            </a>
            <a
              href="#faq"
              className="transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] whitespace-nowrap shrink-0"
            >
              {t('marketing.navFaq')}
            </a>
          </nav>

          {/* Zone 3: Single primary action & utility controls */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={resolvedTheme === 'dark' ? t('marketing.themeToggleLight') : t('marketing.themeToggleDark')}
              className="touch-target inline-flex items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              {resolvedTheme === 'dark' ? (
                <Icon name="Sun" size="sm" className="text-amber-400" />
              ) : (
                <Icon name="Moon" size="sm" className="text-slate-600" />
              )}
            </button>

            {/* Login Link */}
            <a
              href={`${appUrl}/login`}
              className="hidden min-h-[44px] items-center rounded-xl px-3.5 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] sm:inline-flex"
            >
              {t('marketing.logIn')}
            </a>

            {/* Create Account Primary CTA */}
            <a
              href={`${appUrl}/signup`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 text-sm font-bold text-[var(--color-primary-contrast)] transition-colors hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2 sm:px-5 whitespace-nowrap"
            >
              {t('marketing.createAccount')}
            </a>

            {/* Mobile Menu Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? t('marketing.mobileMenuClose') : t('marketing.mobileMenuOpen')}
              className="touch-target inline-flex items-center justify-center rounded-xl border border-[var(--color-border)] p-2.5 text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] lg:hidden"
            >
              {mobileMenuOpen ? <Icon name="X" size="sm" /> : <Icon name="Menu" size="sm" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-5 shadow-xl lg:hidden animate-fadeIn">
            <nav className="flex flex-col gap-3 font-medium text-[var(--color-text)]">
              <a
                href="#platform"
                onClick={closeMobileMenu}
                className="touch-target flex items-center rounded-lg px-3 py-2 text-sm hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-primary)]"
              >
                {t('marketing.navPlatform')}
              </a>
              <a
                href="#metrics"
                onClick={closeMobileMenu}
                className="touch-target flex items-center rounded-lg px-3 py-2 text-sm hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-primary)]"
              >
                {t('marketing.navMetrics')}
              </a>
              <a
                href="#how-it-works"
                onClick={closeMobileMenu}
                className="touch-target flex items-center rounded-lg px-3 py-2 text-sm hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-primary)]"
              >
                {t('marketing.navHowItWorks')}
              </a>
              <a
                href="#calculator"
                onClick={closeMobileMenu}
                className="touch-target flex items-center rounded-lg px-3 py-2 text-sm hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-primary)]"
              >
                {t('marketing.navCalculator')}
              </a>
              <a
                href="#faq"
                onClick={closeMobileMenu}
                className="touch-target flex items-center rounded-lg px-3 py-2 text-sm hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-primary)]"
              >
                {t('marketing.navFaq')}
              </a>

              <div className="my-2 border-t border-[var(--color-border)] pt-3 flex flex-col gap-2.5">
                <a
                  href={`${appUrl}/login`}
                  onClick={closeMobileMenu}
                  className="touch-target flex items-center justify-center rounded-xl border border-[var(--color-border)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)]"
                >
                  {t('marketing.logIn')}
                </a>
                <a
                  href={`${appUrl}/signup`}
                  onClick={closeMobileMenu}
                  className="touch-target flex items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-primary-contrast)] hover:bg-[var(--color-primary-hover)]"
                >
                  {t('marketing.createAccount')}
                </a>
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  );
};
