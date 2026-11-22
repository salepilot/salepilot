import React, { useState } from 'react';
import { storePath } from '@/shared/navigation';
import { Link, useNavigate } from 'react-router-dom';
import { ProductSummary } from '../../../commerce/types';
import { Price } from '../atoms/Price';
import { AvailabilityBadge } from '../atoms/AvailabilityBadge';
import { ProductImage } from '../atoms/ProductImage';
import { AddToCartButton } from '../molecules/AddToCartButton';
import { Button } from '../../atoms/Button';
import { Icon } from '../../atoms/Icon';
import { mapToMoney } from '../../../commerce/mappers';
import { useCart, useProductPrefetch, useStoreConfig } from '../../../commerce/hooks';
import { usePreviewMode } from '../../../commerce/previewMode';
import { useTranslation } from '@/shared/i18n';
import { ApiError } from '@/shared/api';

interface ProductCardProps {
  product: ProductSummary;
  compact?: boolean;
  priority?: boolean;
}

export const ProductCard = React.memo(({ product, compact = false, priority = false }: ProductCardProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const isPreview = usePreviewMode();
  const { data: storeConfig } = useStoreConfig();
  const taxIncluded = storeConfig?.taxIncluded === true;
  const prefetchProduct = useProductPrefetch(product.slug);
  const [addStatus, setAddStatus] = useState<'idle' | 'loading' | 'success' | 'error' | 'disabled'>(
    product.isAvailable ? 'idle' : 'disabled'
  );

  const hasRealDiscount =
    typeof product.previousPriceCop === 'number' && product.previousPriceCop > product.priceCop;

  const requiresVariants = product.hasVariants || product.requiresVariantSelection;
  const productHref = storePath.product(product.slug);

  const handleQuickAdd = async () => {
    if (requiresVariants) {
      navigate(productHref);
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
        navigate(productHref);
        return;
      }
      setAddStatus('error');
      setTimeout(() => setAddStatus('idle'), 3000);
    }
  };

  return (
    <article
      onMouseEnter={() => void prefetchProduct()}
      onFocus={() => void prefetchProduct()}
      onTouchStart={() => void prefetchProduct()}
      className={`group border border-[var(--color-border)] rounded-2xl p-[calc(0.75rem*var(--store-density,1))] sm:p-[calc(1rem*var(--store-density,1))] flex flex-col justify-between bg-[var(--color-surface)] hover:border-[var(--primary-color)] hover:shadow-md transition-all ${
        compact ? 'gap-[calc(0.5rem*var(--store-density,1))]' : 'gap-[calc(0.75rem*var(--store-density,1))] sm:gap-[calc(1rem*var(--store-density,1))]'
      }`}
    >
      <div className="flex flex-col gap-3">
        {/* Image */}
        <div className="relative overflow-hidden rounded-xl bg-[var(--color-surface-subtle)]">
          {/* Duplica el enlace del título: se omite del orden de tabulación y de la lectura. */}
          <Link
            to={productHref}
            tabIndex={-1}
            aria-hidden="true"
            className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          >
            <ProductImage
              src={product.imageUrl}
              alt={product.name}
              decorative
              priority={priority}
              className="group-hover:scale-105 transition-transform duration-300"
            />
          </Link>
          {!product.isAvailable && (
            <div className="absolute top-2 right-2 pointer-events-none">
              <AvailabilityBadge status="out_of_stock" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex flex-col gap-1">
          <h3 className="font-semibold text-[var(--color-text)] line-clamp-2 text-sm sm:text-base">
            <Link
              to={productHref}
              className="rounded hover:text-[var(--primary-color)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            >
              {product.name}
            </Link>
          </h3>
          <Price
            currentPrice={mapToMoney(product.priceCop)}
            previousPrice={hasRealDiscount && product.previousPriceCop ? mapToMoney(product.previousPriceCop) : undefined}
          />
          {taxIncluded && (
            <span className="text-xs text-[var(--color-text-muted)]">{t('storefront.ui.taxIncluded')}</span>
          )}
        </div>
      </div>

      {/* Action Button */}
      <div className="mt-2">
        {product.isBookable ? (
          <Button variant="outline" onClick={() => navigate(productHref)} className="w-full">
            <Icon name="CalendarCheck" size={16} />
            <span>{t('storefront.booking.reserve')}</span>
          </Button>
        ) : requiresVariants ? (
          <Button
            variant="outline"
            onClick={() => navigate(productHref)}
            className="w-full bg-[var(--primary-color-light)] text-[var(--primary-color)] border-[var(--primary-color)] hover:bg-[var(--primary-color)] hover:text-[var(--primary-color-contrast)]"
          ><Icon name="Eye" size="sm" />
            {t('storefront.product.chooseOptions')}
          </Button>
        ) : (
          <AddToCartButton
            status={isPreview ? 'disabled' : addStatus}
            reason={
              isPreview
                ? t('storefront.preview.purchaseDisabled')
                : !product.isAvailable
                  ? t('storefront.product.outOfStock')
                  : undefined
            }
            onClick={handleQuickAdd}
            hideIcon
            compact
            className="px-2 text-sm leading-tight"
          />
        )}
      </div>
    </article>
  );
});
