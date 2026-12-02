import React from 'react';
import { Money } from '../../shared-commerce/types';
import { Price } from '../atoms/Price';
import { useTranslation } from '../../i18n/index';

interface PriceBlockProps {
  price: Money;
  originalPrice?: Money;
  showTaxes?: boolean;
}

export const PriceBlock: React.FC<PriceBlockProps> = ({
  price,
  originalPrice,
  showTaxes = true,
}) => {
  const { t } = useTranslation();
  const hasDiscount = originalPrice && originalPrice.amount > price.amount;
  const discountPercent = hasDiscount
    ? Math.round(((originalPrice.amount - price.amount) / originalPrice.amount) * 100)
    : 0;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline gap-2 flex-wrap">
        <Price currentPrice={price} />
        {hasDiscount && (
          <>
            <Price currentPrice={originalPrice} className="text-[var(--color-text-subtle)] line-through text-sm" />
            <span className="text-[var(--color-success-text)] font-bold text-sm">-{discountPercent}%</span>
          </>
        )}
      </div>
      {showTaxes && (
        <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] font-medium">
          {t('storefront.ui.taxIncluded')}
        </span>
      )}
    </div>
  );
};
