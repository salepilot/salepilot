/* eslint-disable i18next/no-literal-string */
import { useTranslation } from '@/shared/i18n';
import { panelOrigin } from '@/shared/navigation';
import { BrandLogo } from '@/shared/ui';

export const LandingFooter = () => {
  const { t } = useTranslation();
  const appUrl = panelOrigin();

  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <a
              href="#"
              aria-label={t('common.appName')}
              className="inline-flex rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              <BrandLogo variant="full" className="h-8 w-[136px]" />
            </a>
            <p className="text-sm text-[var(--color-text-muted)] max-w-md">
              {t('marketing.footerDescription')}
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium">
            <a
              href="#platform"
              className="text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              {t('marketing.navPlatform')}
            </a>
            <a
              href="#how-it-works"
              className="text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              {t('marketing.navHowItWorks')}
            </a>
            <a
              href={`${appUrl}/terminos`}
              className="text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              {t('marketing.terms')}
            </a>
            <a
              href={`${appUrl}/privacidad`}
              className="text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              {t('marketing.privacy')}
            </a>
          </nav>
        </div>

        <div className="mt-8 border-t border-[var(--color-border)]/50 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--color-text-subtle)]">
          <span>© SalePilot. {t('marketing.copyright')}</span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>Sistemas y servicios operativos</span>
          </span>
        </div>
      </div>
    </footer>
  );
};
