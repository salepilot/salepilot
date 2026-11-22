import React from 'react';
import { useTranslation } from '@/shared/i18n';
import type { Money } from '@/shared/commerce/types';
import { PriceBlock } from '@/shared/ui/commerce/molecules/PriceBlock';

interface ProductStickyBarProps {
  price: Money;
  originalPrice?: Money | undefined;
  taxIncluded?: boolean | undefined;
  /** La acción principal de la ficha (agregar al carrito o ir a reservar). */
  children: React.ReactNode;
}

/**
 * Barra de compra fija al pie en pantallas pequeñas. La ficha la muestra solo cuando la acción principal sale de la
 * vista; desde `lg` no existe. Repite el precio con el aviso de impuestos y la misma acción, nunca una distinta.
 */
export const ProductStickyBar: React.FC<ProductStickyBarProps> = ({ price, originalPrice, taxIncluded = false, children }) => {
  const { t } = useTranslation();
  return (
    <div
      role="region"
      aria-label={t('storefront.product.stickyBarLabel')}
      className="fixed inset-x-0 bottom-0 z-30 flex min-w-0 items-center justify-between gap-4 border-t border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-2xl lg:hidden"
    >
      <div className="min-w-0 shrink">
        <PriceBlock price={price} originalPrice={originalPrice} showTaxes={taxIncluded} />
      </div>
      <div className="min-w-0 flex-1 max-w-[14rem]">{children}</div>
    </div>
  );
};
