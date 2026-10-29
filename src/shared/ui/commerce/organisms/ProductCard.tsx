import React, { useState } from 'react';
import { storePath } from '@/shared/navigation';
import { ProductSummary } from '../../../commerce/types';
import { Price } from '../atoms/Price';
import { AvailabilityBadge } from '../atoms/AvailabilityBadge';
import { AddToCartButton } from '../molecules/AddToCartButton';
import { ProductImage } from '../atoms/ProductImage';
import { mapToMoney } from '../../../commerce/mappers';
import { useCart, useProduct } from '../../../commerce/hooks';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { ApiError } from '@/shared/api';

/** El catálogo puede indicar que el producto exige elegir variante (talla, color…) antes de agregarlo. */
type ProductWithVariantInfo = ProductSummary & { hasVariants?: boolean; requiresVariantSelection?: boolean };

interface ProductCardProps {
  product: ProductWithVariantInfo;
  compact?: boolean;
  priority?: boolean;
}

export const ProductCard = React.memo(({ product, compact = false, priority = false }: ProductCardProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { prefetchProduct } = useProduct(product.slug);
  const [addStatus, setAddStatus] = useState<'idle' | 'loading' | 'success' | 'error' | 'disabled'>(
    product.isAvailable ? 'idle' : 'disabled'
  );

  const hasRealDiscount =
    typeof product.previousPriceCop === 'number' && product.previousPriceCop > product.priceCop;

  const requiresVariants = product.hasVariants || product.requiresVariantSelection;

  const handleQuickAdd = async () => {
    if (requiresVariants) {
      navigate(storePath.product(product.slug));
      return;
    }

    setAddStatus('loading');
    try {
      await addToCart({ productId: product.id, quantity: 1 });
      setAddStatus('success');
      setTimeout(() => setAddStatus('idle'), 2000);
    } catch (error) {
      // El resumen del listado no trae las variantes: si el servidor pide elegir una, se lleva a la ficha.
      if (error instanceof ApiError && error.code === 'variant_required') {
        navigate(storePath.product(product.slug));
        return;
      }
      setAddStatus('error');
      setTimeout(() => setAddStatus('idle'), 3000);
    }
  };

  return (
    <article
      onClick={() => navigate(storePath.product(product.slug))}
      onMouseEnter={() => prefetchProduct()}
      onFocus={() => prefetchProduct()}
      className={`group cursor-pointer border border-[var(--color-border)] rounded-2xl p-4 flex flex-col justify-between bg-[var(--color-surface)] hover:border-[var(--primary-color)] hover:shadow-md transition-all ${
        compact ? 'gap-2' : 'gap-4'
      }`}
    >
      <div className="flex flex-col gap-3">
        {/* Image */}
        <div className="relative overflow-hidden rounded-xl bg-[var(--color-surface-subtle)] aspect-square w-full">
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            priority={priority}
            className="group-hover:scale-105 transition-transform duration-300"
          />
          {!product.isAvailable && (
            <div className="absolute top-2 right-2">
              <AvailabilityBadge status="out_of_stock" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex flex-col gap-1">
          <h3 className="font-semibold text-[var(--color-text)] group-hover:text-[var(--primary-color)] transition-colors line-clamp-2 text-base">
            {product.name}
          </h3>
          <Price
            currentPrice={mapToMoney(product.priceCop)}
            previousPrice={hasRealDiscount && product.previousPriceCop ? mapToMoney(product.previousPriceCop) : undefined}
          />
        </div>
      </div>

      {/* Action Button */}
      <div className="mt-2">
        {requiresVariants ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(storePath.product(product.slug));
            }}
            className="w-full py-2.5 px-4 text-sm font-semibold text-[var(--primary-color)] bg-[var(--primary-color-light)] hover:bg-[var(--primary-color)] hover:text-[var(--primary-color-contrast)] rounded-xl transition-colors border border-[var(--primary-color)]"
          >
            {t('storefront.product.viewOptions')}
          </button>
        ) : (
          <AddToCartButton
            status={addStatus}
            reason={!product.isAvailable ? t('storefront.product.outOfStock') : undefined}
            onClick={handleQuickAdd}
            hideIcon
            className="px-2 text-sm whitespace-normal leading-tight"
          />
        )}
      </div>
    </article>
  );
});
