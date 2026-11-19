import React, { useState } from 'react';
import { storePath } from '@/shared/navigation';
import { Button, Icon, LinkButton, MoneyText, Skeleton, TextLink } from '@/shared/ui';
import { AvailabilityBadge, ProductImage } from '@/shared/ui/commerce/atoms';
import { useCart, useProductById } from '@/shared/commerce';
import { analytics } from '@/shared/analytics';
import { ASSISTANT_ANALYTICS_SOURCE, STORE_EVENTS } from '@/shared/analytics/events.constants';
import { readAssistantConversationId } from '../hooks/useAssistantChat';
import { useTranslation } from '@/shared/i18n';
import { availabilityStatusForProduct } from '../model/assistantProduct';

interface AssistantProductCardProps {
  productId: string;
}

/**
 * Tarjeta de un producto que el asesor recomienda. Los datos (precio, imagen, disponibilidad)
 * se leen del catálogo real; el asesor solo aporta el id. Agregar al carrito es siempre una
 * acción explícita de la persona. Un servicio no se agrega al carrito: se reserva en su ficha, donde la
 * persona elige el horario y confirma; el asesor nunca reserva por ella.
 */
export const AssistantProductCard: React.FC<AssistantProductCardProps> = ({ productId }) => {
  const { t } = useTranslation();
  const { data: product, isLoading } = useProductById(productId);
  const { addToCart, isAddingToCart } = useCart();
  const [added, setAdded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (isLoading) {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    );
  }
  // Si el id no existe en el catálogo, no se muestra nada: el asesor no puede inventar productos.
  if (!product) return null;

  // Con varias variantes (talla, color…) la persona debe elegir en la ficha; no se asume una por ella.
  const needsOptions = product.variants.length > 1;
  const isBookable = Boolean(product.booking);
  const productPath = storePath.product(product.slug, readAssistantConversationId());

  const handleAdd = async () => {
    setFailed(false);
    try {
      const onlyVariant = product.variants[0];
      await addToCart({ productId: product.id, quantity: 1, ...(onlyVariant ? { variantId: onlyVariant.id } : {}) });
      analytics.track(STORE_EVENTS.assistantAddToCart, {
        source: ASSISTANT_ANALYTICS_SOURCE.assistant,
        product_id: product.id,
        variant_id: onlyVariant?.id,
      });
      setAdded(true);
    } catch {
      setFailed(true);
    }
  };

  return (
    <article className="flex gap-3 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
      {product.imageUrl && (
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          decorative
          aspectRatio="free"
          className="h-16 w-16 shrink-0 rounded-lg object-cover"
        />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="text-sm font-semibold text-[var(--color-text)] line-clamp-2 leading-snug" title={product.name}>
          {product.name}
        </h3>
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <MoneyText amount={product.price.amount} size="md" className="font-bold" />
          {product.previousPrice && (
            <span className="inline-flex items-baseline gap-1">
              <span className="text-[10px] font-medium text-[var(--color-text-muted)]">
                {t('storefront.product.previousPrice')}
              </span>
              <MoneyText
                amount={product.previousPrice.amount}
                size="sm"
                className="line-through text-[var(--color-text-muted)]"
              />
            </span>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pb-0.5">
          <AvailabilityBadge
            status={availabilityStatusForProduct(product)}
            quantity={product.stock}
            showDot={false}
            className="text-[10px]"
          />
          {needsOptions && (
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {t('storefront.assistant.optionsCountMany', { count: product.variants.length })}
            </span>
          )}
          <span className="text-[10px] font-medium uppercase text-[var(--color-text-muted)]">
            {t('storefront.assistant.taxIncluded')}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {isBookable ? (
            <LinkButton
              to={productPath}
              size="sm"
              variant="primary"
              onClick={() => analytics.track(STORE_EVENTS.assistantReserveClick, { product_id: product.id })}
            >
              <Icon name="CalendarCheck" size={14} />
              <span>{t('storefront.booking.reserve')}</span>
            </LinkButton>
          ) : !product.isAvailable ? (
            <span className="text-xs font-medium text-[var(--color-text-muted)]">
              {t('storefront.product.outOfStock')}
            </span>
          ) : needsOptions ? (
            <TextLink to={productPath} standalone className="text-xs">
              {t('storefront.product.viewOptions')}
            </TextLink>
          ) : (
            <Button
              size="sm"
              variant="primary"
              onClick={handleAdd}
              isLoading={isAddingToCart}
              disabled={added}
              aria-label={
                added
                  ? t('storefront.assistant.added')
                  : t('storefront.assistant.addToCartLabel', { name: product.name })
              }
            ><Icon name="ShoppingCart" size="sm" />
              {added ? t('storefront.assistant.added') : t('storefront.product.addToCart')}
            </Button>
          )}
          {product.isAvailable && !needsOptions && !isBookable && (
            <TextLink to={productPath} standalone className="text-xs">
              {t('storefront.assistant.viewProduct')}
            </TextLink>
          )}
        </div>
        {(added || failed) && (
          <p role="status" className="text-xs text-[var(--color-text-muted)]">
            {added ? t('storefront.assistant.addedStatus', { name: product.name }) : ''}
            {failed ? t('storefront.assistant.addFailed') : ''}
          </p>
        )}
      </div>
    </article>
  );
};
