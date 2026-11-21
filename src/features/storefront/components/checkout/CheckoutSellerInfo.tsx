import React from 'react';
import { TextLink } from '@/shared/ui';
import { policyPath, safeExternalUrl } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { storePath } from '@/shared/navigation';
import type { components } from '@/shared/api';

type StoreConfig = components['schemas']['StoreConfig'];

interface CheckoutSellerInfoProps {
  config: StoreConfig | undefined;
}

/**
 * Quién vende, cómo contactarlo y el retracto, visibles antes de pagar (Ley 1480).
 * Sale solo de la configuración del negocio: si falta un dato se dice, no se inventa.
 */
export const CheckoutSellerInfo: React.FC<CheckoutSellerInfoProps> = ({ config }) => {
  const { t } = useTranslation();
  if (!config) return null;

  const { legalData } = config;
  const companyName = legalData.companyName || config.businessName;
  const pqr = safeExternalUrl(config.pqrChannelUrl);
  const hasContact = Boolean(legalData.phone || legalData.supportEmail || pqr);
  const hasWithdrawalPolicy = Boolean(config.policies.rightOfWithdrawal);

  return (
    <section aria-labelledby="checkout-seller-title" className="space-y-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 text-sm">
      <h2 id="checkout-seller-title" className="font-bold text-[var(--color-text)]">
        {t('storefront.checkout.sellerTitle')}
      </h2>
      <ul className="space-y-1 text-[var(--color-text-muted)]">
        {companyName && <li className="font-semibold text-[var(--color-text)]">{companyName}</li>}
        {legalData.nit && <li>{t('storefront.footer.nit', { nit: legalData.nit })}</li>}
        {legalData.address && <li>{t('storefront.footer.address', { address: legalData.address })}</li>}
        {legalData.phone && <li>{t('storefront.footer.phone', { phone: legalData.phone })}</li>}
        {legalData.supportEmail && <li>{t('storefront.footer.email', { email: legalData.supportEmail })}</li>}
        {pqr && (
          <li>
            <TextLink href={pqr} external underline="always">
              {t('storefront.footer.pqrChannel')}
              <span className="sr-only"> {t('storefront.footer.opensInNewTab')}</span>
            </TextLink>
          </li>
        )}
      </ul>
      {!legalData.nit && !hasContact && <p className="text-xs text-[var(--color-text-muted)]">{t('storefront.checkout.sellerMissing')}</p>}
      <p className="text-xs text-[var(--color-text-muted)]">
        {t('storefront.checkout.withdrawalNotice')}{' '}
        {hasWithdrawalPolicy ? (
          <TextLink href={policyPath('withdrawal')} underline="always">
            {t('storefront.checkout.withdrawalLink')}
          </TextLink>
        ) : (
          <TextLink href={storePath.policies()} underline="always">
            {t('storefront.checkout.legalCenterLink')}
          </TextLink>
        )}
      </p>
    </section>
  );
};
