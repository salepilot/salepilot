import React from 'react';
import { useStoreConfig } from '@/shared/commerce';
import { useTranslation } from '@/shared/i18n';
import { Icon } from '@/shared/ui';
import { PolicyHighlight } from '@/shared/ui/commerce/molecules/PolicyHighlight';
import { firstParagraph, policyPath } from '@/shared/commerce/policies';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';

export const StorefrontPolicyHighlights: React.FC<{ enabled?: boolean }> = ({ enabled = true }) => {
  const { t } = useTranslation();
  const { data: config } = useStoreConfig();
  const shipping = config?.policies ? firstParagraph(config.policies.shipping) : '';
  const returns = config?.policies ? firstParagraph(config.policies.returns) : '';
  const warranty = config?.policies ? firstParagraph(config.policies.warranty) : '';

  if (!enabled || (!shipping && !returns && !warranty)) return null;

  return (
    <section className={RESPONSIVE_GRID.plans}>
      {shipping && (
        <PolicyHighlight
          icon={<Icon name="Package" size={24} />}
          title={t('storefront.home.shippingTitle')}
          text={shipping}
          link={{ to: policyPath('shipping'), label: t('storefront.ui.viewPolicy') }}
        />
      )}
      {returns && (
        <PolicyHighlight
          icon={<Icon name="RefreshCw" size={24} />}
          title={t('storefront.home.returnsTitle')}
          text={returns}
          link={{ to: policyPath('returns'), label: t('storefront.ui.viewPolicy') }}
        />
      )}
      {warranty && (
        <PolicyHighlight
          icon={<Icon name="ShieldCheck" size={24} />}
          title={t('storefront.home.warrantyTitle')}
          text={warranty}
          link={{ to: policyPath('warranty'), label: t('storefront.ui.viewPolicy') }}
        />
      )}
    </section>
  );
};
