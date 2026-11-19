import { authPath, panelPath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';
import { BackButton, Card, IconTile, TextLink } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { LEGAL_COUNTRIES } from './legalCenter.constants';

/**
 * Centro legal público (conjunto A, docs/legal/README.md): enlaza los términos y la privacidad de la app
 * y reúne, por país, las normas y la autoridad de cada mercado. No contiene textos de tiendas: esos los
 * publica cada negocio en `/politicas/:key` de su host.
 */
export const LegalCenterPage = () => {
  const { t } = useTranslation();

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center gap-3">
        <BackButton fallback={panelPath.root()} label={t('legalDocs.backAria')} />
        <span className="text-xs font-medium text-[var(--color-text-muted)]">{t('legalDocs.publicDocument')}</span>
      </div>

      <header className="space-y-1">
        <h1 tabIndex={-1} className="text-2xl font-extrabold text-[var(--color-text)] tracking-tight outline-none">
          {t('legalCenter.title')}
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">{t('legalCenter.description')}</p>
        <p className="text-xs text-[var(--color-text-muted)]">{t('legalCenter.lastUpdate')}</p>
      </header>

      <section aria-labelledby="legal-center-documents" className="space-y-3">
        <div className="space-y-1">
          <h2 id="legal-center-documents" className="text-base font-bold text-[var(--color-text)]">
            {t('legalCenter.documentsTitle')}
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">{t('legalCenter.documentsDescription')}</p>
        </div>
        <div className={RESPONSIVE_GRID.form}>
          <Card className="flex min-w-0 items-start gap-3 p-4">
            <IconTile name="FileText" />
            <div className="min-w-0 space-y-1">
              <h3 className="text-sm font-bold text-[var(--color-text)]">{t('legalDocs.terms.title')}</h3>
              <p className="text-sm text-[var(--color-text-muted)]">{t('legalDocs.terms.description')}</p>
              <TextLink href={authPath.terms()} trailingIcon="ArrowRight" className="text-sm">
                {t('legalCenter.termsLink')}
              </TextLink>
            </div>
          </Card>
          <Card className="flex min-w-0 items-start gap-3 p-4">
            <IconTile name="ShieldCheck" />
            <div className="min-w-0 space-y-1">
              <h3 className="text-sm font-bold text-[var(--color-text)]">{t('legalDocs.privacy.title')}</h3>
              <p className="text-sm text-[var(--color-text-muted)]">{t('legalDocs.privacy.description')}</p>
              <TextLink href={authPath.privacy()} trailingIcon="ArrowRight" className="text-sm">
                {t('legalCenter.privacyLink')}
              </TextLink>
            </div>
          </Card>
        </div>
      </section>

      <section aria-labelledby="legal-center-countries" className="space-y-3">
        <div className="space-y-1">
          <h2 id="legal-center-countries" className="text-base font-bold text-[var(--color-text)]">
            {t('legalCenter.countriesTitle')}
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">{t('legalCenter.countriesDescription')}</p>
        </div>
        <ul className={RESPONSIVE_GRID.form}>
          {LEGAL_COUNTRIES.map((country) => (
            <li key={country.code} className="min-w-0">
              <Card className="h-full space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <IconTile name="Globe" size="sm" />
                  <h3 className="text-sm font-bold text-[var(--color-text)]">{t(country.nameKey)}</h3>
                </div>
                <p className="text-sm text-[var(--color-text-muted)]">
                  <span className="font-medium text-[var(--color-text)]">{t('legalCenter.lawsLabel')}: </span>
                  {t(country.lawsKey)}
                </p>
                <ul className="space-y-1">
                  {country.links.map((link) => (
                    <li key={link.url}>
                      <TextLink href={link.url} external trailingIcon="ExternalLink" className="text-sm">
                        {t(link.labelKey)}
                      </TextLink>
                    </li>
                  ))}
                </ul>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <div role="note" className="space-y-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 text-xs">
        <p className="font-bold text-[var(--color-text)]">{t('legalCenter.storesNoticeTitle')}</p>
        <p className="leading-relaxed text-[var(--color-text-muted)]">{t('legalCenter.storesNotice')}</p>
      </div>
    </div>
  );
};
