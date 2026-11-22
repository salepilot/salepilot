import React from 'react';
import { Icon } from '@/shared/ui';
import type { IconName } from '@/shared/ui';
import { policyPath } from '@/shared/commerce/policies';
import type { Money, Product } from '@/shared/commerce/types';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { ProductGallery } from '@/shared/ui/commerce/organisms/ProductGallery';
import { PriceBlock } from '@/shared/ui/commerce/molecules/PriceBlock';
import { VariantSelector } from '@/shared/ui/commerce/molecules/VariantSelector';
import { QuantityStepper } from '@/shared/ui/commerce/molecules/QuantityStepper';
import { AddToCartButton } from '@/shared/ui/commerce/molecules/AddToCartButton';
import { PolicyHighlight } from '@/shared/ui/commerce/molecules/PolicyHighlight';
import { AvailabilityBadge } from '@/shared/ui/commerce/atoms/AvailabilityBadge';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { LegalNotice } from '@/shared/ui/commerce/organisms/LegalNotice';
import { Button } from '@/shared/ui/atoms/Button';
import { AlertBanner } from '@/shared/ui/molecules/AlertBanner';
import { BookingPanel } from './booking/BookingPanel';
import { PRODUCT_POLICY_KEYS } from '../pages/productDetail.constants';

export interface ProductPolicyBadge {
  key: (typeof PRODUCT_POLICY_KEYS)[keyof typeof PRODUCT_POLICY_KEYS];
  name: IconName;
  title: string;
  text: string;
}

export interface ProductBuyBoxProps {
  product: Product;
  galleryImages: { url: string; alt: string }[];
  headingRef: React.Ref<HTMLHeadingElement>;
  variantSelectorRef: React.Ref<HTMLDivElement>;
  primaryActionRef: React.Ref<HTMLDivElement>;
  currentPriceMoney: Money;
  previousPriceMoney: Money | undefined;
  isAvailable: boolean;
  hasVariants: boolean;
  /** `StoreConfig.taxIncluded`: solo se afirma «IVA incluido» cuando el servidor lo declara. */
  taxIncluded: boolean;
  selectedVariantId: string | undefined;
  variantError: string | null;
  assistantConversationId: string | null;
  quantity: number;
  maxStock: number;
  addError: TranslationKey | null;
  isPreview: boolean;
  isAddingToCart: boolean;
  showAssistant: boolean;
  policyBadges: ProductPolicyBadge[];
  onSelectVariant: (variantId: string) => void;
  onQuantityChange: (quantity: number) => void;
  onDismissAddError: () => void;
  onAddToCart: () => void | Promise<void>;
  onOpenAssistant: () => void;
}

/** Bloque de compra compartido por la ficha clásica y por `templates.product`: galería, precio, variantes, cantidad y políticas. */
export const ProductBuyBox: React.FC<ProductBuyBoxProps> = ({
  product,
  galleryImages,
  headingRef,
  variantSelectorRef,
  primaryActionRef,
  currentPriceMoney,
  previousPriceMoney,
  isAvailable,
  hasVariants,
  taxIncluded,
  selectedVariantId,
  variantError,
  assistantConversationId,
  quantity,
  maxStock,
  addError,
  isPreview,
  isAddingToCart,
  showAssistant,
  policyBadges,
  onSelectVariant,
  onQuantityChange,
  onDismissAddError,
  onAddToCart,
  onOpenAssistant,
}) => {
  const { t } = useTranslation();
  return (
    <div className={RESPONSIVE_GRID.detail}>
      {/* Gallery */}
      <div className="w-full">
        <ProductGallery images={galleryImages} />
      </div>

      {/* Info & Buy Box */}
      <div className="flex flex-col gap-6">
        <div>
          {product.category && (
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)]">
              {product.category.name}
            </span>
          )}
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text)] tracking-tight mt-1 focus:outline-none"
          >
            {product.name}
          </h1>
        </div>

        {/* Pricing */}
        <div className="bg-[var(--color-surface-subtle)] border rounded-2xl p-4 flex items-center justify-between">
          <PriceBlock
            price={currentPriceMoney}
            originalPrice={previousPriceMoney}
            showTaxes={taxIncluded}
          />

          {/* Availability */}
          <div className="text-right">
            {isAvailable ? (
              <AvailabilityBadge status="in_stock" label={t('storefront.product.available')} />
            ) : (
              <AvailabilityBadge status="out_of_stock" />
            )}
          </div>
        </div>

        {/* Variants Selector */}
        {hasVariants && (
          <VariantSelector
            ref={variantSelectorRef}
            variants={product.variants || []}
            selectedVariantId={selectedVariantId}
            onSelect={onSelectVariant}
            hasError={Boolean(variantError)}
            errorMessage={variantError || undefined}
          />
        )}

        {product.booking && (
          <div ref={primaryActionRef}>
            <BookingPanel productId={product.id} productSlug={product.slug} info={product.booking} conversationId={assistantConversationId} />
          </div>
        )}

        {/* Quantity & Add To Cart (los servicios con cita se reservan en el panel de arriba) */}
        <div className="space-y-4 pt-2">
          {!product.booking && (
          <>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--color-text)]">{t('storefront.product.quantity')}</span>
            <QuantityStepper
              quantity={quantity}
              onChange={onQuantityChange}
              min={1}
              max={maxStock}
              disabled={!isAvailable}
            />
          </div>

          {addError && (
            <AlertBanner variant="warning" title={t(addError)}>
              <Button size="sm" variant="ghost" onClick={onDismissAddError}>
                <Icon name="Check" size={14} />
                <span>{t('common.gotIt')}</span>
              </Button>
            </AlertBanner>
          )}

          <div ref={primaryActionRef}>
            <AddToCartButton
              status={isPreview ? 'disabled' : isAddingToCart ? 'loading' : !isAvailable ? 'disabled' : 'idle'}
              reason={
                isPreview
                  ? t('storefront.preview.purchaseDisabled')
                  : !isAvailable
                    ? t('storefront.product.outOfStock')
                    : undefined
              }
              onClick={onAddToCart}
              className="w-full py-3 text-base shadow-sm"
            />
          </div>
          </>
          )}

          {/* Atajo al asesor: abre el mismo panel global con este producto como contexto. */}
          {showAssistant && (
            <Button
              variant="outline"
              size="lg"
              onClick={onOpenAssistant}
              aria-haspopup="dialog"
              className="w-full flex items-center justify-center gap-2 border-[var(--color-primary)] text-[var(--color-primary)] hover:bg-[var(--color-primary-light)] py-3"
            >
              <Icon name="MessageSquare" size={20} />
              <span>{t('storefront.product.askAssistant')}</span>
            </Button>
          )}
        </div>

        {/* Políticas del negocio (solo si las configuró) */}
        {policyBadges.length > 0 && (
          <div className={`${RESPONSIVE_GRID.entity} pt-6 text-xs text-[var(--color-text-muted)]`}>
            {policyBadges.map(({ key, name, title, text }) => (
              <PolicyHighlight
                key={key}
                variant="inline"
                icon={<Icon name={name} size="md" />}
                title={title}
                text={text}
                link={{ to: policyPath(key), label: t('storefront.ui.viewPolicy') }}
              />
            ))}
          </div>
        )}

        {/* Legal Notice */}
        <LegalNotice />
      </div>
    </div>
  );
};
