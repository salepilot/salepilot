import React from 'react';
import { useStoreConfig } from '../../../commerce/hooks';
import { firstParagraph, policyPath } from '../../../commerce/policies';
import { TextLink } from '../../atoms/TextLink';
import { useTranslation } from '@/shared/i18n';

/**
 * Aviso de envío y retracto en la ficha. Solo muestra lo que el negocio configuró;
 * sin texto de respaldo inventado.
 */
export const LegalNotice: React.FC = () => {
  const { t } = useTranslation();
  const { data: config } = useStoreConfig();

  const shipping = config ? firstParagraph(config.policies.shipping) : '';
  const withdrawal = config ? firstParagraph(config.policies.rightOfWithdrawal) : '';
  if (!shipping && !withdrawal) return null;

  return (
    <details className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 text-xs text-[var(--color-text)]">
      <summary className="cursor-pointer rounded-sm font-semibold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]">
        {t('storefront.product.legalSummary')}
      </summary>
      <div className="mt-2 flex flex-col gap-2">
        {shipping && (
          <p>
            {shipping}{' '}
            <TextLink to={policyPath('shipping')} underline="always">
              {t('storefront.footer.shipping')}
            </TextLink>
          </p>
        )}
        {withdrawal && (
          <p>
            {withdrawal}{' '}
            <TextLink to={policyPath('withdrawal')} underline="always">
              {t('storefront.footer.withdrawal')}
            </TextLink>
          </p>
        )}
      </div>
    </details>
  );
};
