import React from 'react';
import { Link } from 'react-router-dom';
import { storePath } from '@/shared/navigation';
import { useStoreConfig } from '../../../commerce/hooks';
import { CONSUMER_AUTHORITY_URL, policyPath, safeExternalUrl } from '../../../commerce/policies';
import { Icon } from '../../atoms/Icon';
import { Skeleton } from '../../atoms/Skeleton';
import { useTranslation } from '@/shared/i18n';
import { useConsent } from '@/shared/consent';
import { FOOTER_LINK_CLASS } from './storeFooter.styles';
import type { TranslationKey } from '@/shared/i18n/types';
import { RESPONSIVE_GRID } from '../../responsive.constants';

/**
 * Pie de la tienda. Los datos del vendedor y los enlaces legales salen SOLO de la
 * configuración del negocio: si falta un dato no se muestra uno inventado. La columna legal es corta a propósito:
 * el Centro legal reúne los ocho documentos (envíos, cambios, garantía, retracto, reversión y PQR) y el pie solo
 * enlaza a él, a los términos, a la privacidad y a la autoridad de consumo.
 */
export const StoreFooter: React.FC = () => {
  const { t } = useTranslation();
  const { data: config, isLoading } = useStoreConfig();
  const { openPreferences } = useConsent();

  if (isLoading && !config) {
    // Esqueleto con la altura final del pie (patrón de carga de sección, R10-TI-25).
    return (
      <footer className="mt-12 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-4 py-10 sm:px-6 lg:px-8">
        <div role="status" aria-busy="true" className={`mx-auto max-w-7xl ${RESPONSIVE_GRID.plans}`}>
          <span className="sr-only">{t('common.loading')}</span>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      </footer>
    );
  }

  if (!config) return null;

  const { legalData } = config;
  const terms = safeExternalUrl(config.termsUrl);
  const privacy = safeExternalUrl(config.privacyUrl);
  const pqr = safeExternalUrl(config.pqrChannelUrl);
  const companyName = legalData.companyName || config.businessName;
  const hasTermsPage = Boolean(config.policies.terms?.trim());
  const hasPrivacyPage = Boolean(config.policies.privacy?.trim());

  const external = (href: string, label: TranslationKey) => (
    <li key={label}>
      <a href={href} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK_CLASS}>
        {t(label)}
        <Icon name="ExternalLink" size="xs" className="ml-1 inline-block align-text-top" />
        <span className="sr-only"> {t('storefront.footer.opensInNewTab')}</span>
      </a>
    </li>
  );

  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] py-10 px-4 sm:px-6 lg:px-8 mt-12">
      <div className={`mx-auto max-w-7xl ${RESPONSIVE_GRID.plans}`}>
        <section aria-labelledby="footer-seller" className="space-y-2">
          <h2 id="footer-seller" className="font-bold text-[var(--color-text)]">
            {t('storefront.footer.sellerData')}
          </h2>
          <p className="text-sm font-semibold text-[var(--color-text)]">{companyName}</p>
          <ul className="space-y-1 text-sm text-[var(--color-text-muted)]">
            {legalData.nit && <li>{t('storefront.footer.nit', { nit: legalData.nit })}</li>}
            {legalData.address && <li>{t('storefront.footer.address', { address: legalData.address })}</li>}
          </ul>
        </section>

        <section aria-labelledby="footer-care" className="space-y-2">
          <h2 id="footer-care" className="font-bold text-[var(--color-text)]">
            {t('storefront.footer.customerCare')}
          </h2>
          <ul className="space-y-1 text-sm text-[var(--color-text-muted)]">
            {legalData.phone && <li>{t('storefront.footer.phone', { phone: legalData.phone })}</li>}
            {legalData.supportEmail && <li>{t('storefront.footer.email', { email: legalData.supportEmail })}</li>}
          </ul>
          {pqr && (
            <ul>
              {external(pqr, 'storefront.footer.pqrChannel')}
            </ul>
          )}
        </section>

        <nav aria-labelledby="footer-legal" className="space-y-2">
          <h2 id="footer-legal" className="font-bold text-[var(--color-text)]">
            {t('storefront.footer.legal')}
          </h2>
          <ul className="text-sm">
            <li>
              <Link to={storePath.policies()} className={`${FOOTER_LINK_CLASS} font-semibold`}>
                {t('storefront.footer.legalCenter')}
              </Link>
            </li>
            {hasTermsPage ? (
              <li>
                <Link to={policyPath('terms')} className={FOOTER_LINK_CLASS}>
                  {t('storefront.footer.terms')}
                </Link>
              </li>
            ) : terms && external(terms, 'storefront.footer.terms')}
            {hasPrivacyPage ? (
              <li>
                <Link to={policyPath('privacy')} className={FOOTER_LINK_CLASS}>
                  {t('storefront.footer.privacy')}
                </Link>
              </li>
            ) : privacy && external(privacy, 'storefront.footer.privacy')}
            {external(CONSUMER_AUTHORITY_URL, 'storefront.footer.sic')}
            <li>
              <button type="button" onClick={openPreferences} className={FOOTER_LINK_CLASS}>
                <Icon name="Cookie" size="xs" className="mr-1 inline-block" />
                {t('consent.footerLink')}
              </button>
            </li>
          </ul>
        </nav>
      </div>

      <p className="max-w-7xl mx-auto border-t border-[var(--color-border)] mt-8 pt-6 text-center text-xs text-[var(--color-text-muted)]">
        {t('storefront.footer.copyright', { year: new Date().getFullYear(), name: companyName })}
      </p>
    </footer>
  );
};
