import React from 'react';
import { Link } from 'react-router-dom';
import { useStoreConfig } from '../../../commerce/hooks';
import { firstParagraph, policyPath } from '../../../commerce/policies';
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
          <Link to={policyPath('shipping')} className="underline text-[var(--color-primary)]">
            {t('storefront.footer.shipping')}
          </Link>
        </p>
      )}
      {withdrawal && (
        <p>
          {withdrawal}{' '}
          <Link to={policyPath('withdrawal')} className="underline text-[var(--color-primary)]">
            {t('storefront.footer.withdrawal')}
          </Link>
        </p>
      )}
    </div>
  );
};
