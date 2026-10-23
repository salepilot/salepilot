import React from 'react';
import { Money } from '../../../commerce/types';
import { Price } from '../atoms/Price';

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
            <Price currentPrice={originalPrice} className="text-gray-400 line-through text-sm" />
            <span className="text-green-600 font-bold text-sm">-{discountPercent}%</span>
          </>
        )}
      </div>
      {showTaxes && (
        <span className="text-[10px] uppercase tracking-wider text-gray-500 font-medium">
          IVA Incluido
        </span>
      )}
    </div>
  );
};
