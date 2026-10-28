import React from 'react';
import { useTranslation } from '@/shared/i18n';

interface AvailabilityBadgeProps {
  status: 'in_stock' | 'low_stock' | 'out_of_stock' | 'on_order';
  quantity?: number;
}

export const AvailabilityBadge: React.FC<AvailabilityBadgeProps> = ({ status, quantity }) => {
  const { t } = useTranslation();
  const getLabel = () => {
    switch (status) {
      case 'in_stock': return t('storefront.ui.inStock');
      case 'low_stock': return t('storefront.ui.lowStock', { quantity: quantity ?? 0 });
      case 'out_of_stock': return t('storefront.ui.outOfStock');
      case 'on_order': return t('storefront.ui.onOrder');
    }
  };

  return <span className="text-sm font-medium text-[var(--color-text)]">{getLabel()}</span>;
};
