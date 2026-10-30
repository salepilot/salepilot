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
    <div className="bg-[var(--color-surface-subtle)] border border-[var(--color-border)] p-4 rounded-xl text-xs text-[var(--color-text)] flex flex-col gap-2">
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
  );
};
