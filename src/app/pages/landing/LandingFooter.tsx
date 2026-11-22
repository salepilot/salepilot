import { useTranslation } from '@/shared/i18n';
import { authPath } from '@/shared/navigation';
import { useConsent } from '@/shared/consent';
import { useState } from 'react';
import { ContactDialog } from '@/app/components/ContactDialog';
import { BrandLogo } from '@/shared/ui';
import { LANDING_NAV_ITEMS } from './landingSections.constants';

export const LandingFooter = () => {
  const { t } = useTranslation();
  const { openPreferences } = useConsent();
  const [isContactOpen, setIsContactOpen] = useState(false);

  const legalLinks = [
    { href: authPath.terms(), label: t('marketing.terms') },
    { href: authPath.privacy(), label: t('marketing.privacy') },
  ];

  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <a
              href="/"
              aria-label={t('common.appName')}
              className="inline-flex rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              <BrandLogo variant="full" className="h-8 w-[136px]" />
            </a>
            <p className="text-sm text-[var(--color-text-muted)] max-w-md">
              {t('marketing.footerDescription')}
            </p>
          </div>

          <nav aria-label={t('marketing.footerNavLabel')} className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium">
            {LANDING_NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              >
                {t(item.labelKey)}
              </a>
            ))}
            {legalLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => setIsContactOpen(true)}
              className="inline-flex min-h-[44px] items-center text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              {t('marketing.footerContact')}
            </button>
            <button
              type="button"
              onClick={openPreferences}
              className="inline-flex min-h-[44px] items-center text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              {t('consent.footerLink')}
            </button>
          </nav>
        </div>

        <div className="mt-8 border-t border-[var(--color-border)]/50 pt-6 text-center text-xs text-[var(--color-text-subtle)]">
          <span>{t('marketing.footerCopyright', { year: new Date().getFullYear() })}</span>
        </div>
      </div>
      <ContactDialog isOpen={isContactOpen} onClose={() => setIsContactOpen(false)} />
    </footer>
  );
};
