import React, { useState } from 'react';
import { storePath } from '@/shared/navigation';
import { Button, Icon, LinkButton, Skeleton, TextLink } from '@/shared/ui';
import { ProductImage } from '@/shared/ui/commerce/atoms';
import { useCart, useProduct } from '@/shared/commerce';
import { useTranslation } from '@/shared/i18n';

interface AssistantProductCardProps {
  productId: string;
}

/**
 * Tarjeta de un producto que el asistente recomienda. Los datos (precio, imagen, disponibilidad)
 * se leen del catálogo real; el asistente solo aporta el id. Agregar al carrito es siempre una
 * acción explícita de la persona. Un servicio no se agrega al carrito: se reserva en su ficha, donde la
 * persona elige el horario y confirma; el asistente nunca reserva por ella.
 */
export const AssistantProductCard: React.FC<AssistantProductCardProps> = ({ productId }) => {
  const { t } = useTranslation();
  const { data: product, isLoading } = useProduct(productId);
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
  // Si el id no existe en el catálogo, no se muestra nada: el asistente no puede inventar productos.
  if (!product) return null;

  // Con varias variantes (talla, color…) la persona debe elegir en la ficha; no se asume una por ella.
  const needsOptions = product.variants.length > 1;
  const isBookable = Boolean(product.booking);
  const productPath = storePath.product(product.slug);

  const handleAdd = async () => {
    setFailed(false);
    try {
      const onlyVariant = product.variants[0];
      await addToCart({ productId: product.id, quantity: 1, ...(onlyVariant ? { variantId: onlyVariant.id } : {}) });
      setAdded(true);
    } catch {
      setFailed(true);
    }
  };

  return (
    <article className="flex gap-3 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
      {product.imageUrl && (
        <ProductImage src={product.imageUrl} alt={product.name} decorative aspectRatio="free" className="h-16 w-16 shrink-0 rounded-lg" />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="text-sm font-semibold text-[var(--color-text)] truncate">{product.name}</h3>
        <p className="text-sm font-bold text-[var(--color-text)]">
          {product.price.formatted}{' '}
          <span className="text-[10px] font-medium uppercase text-[var(--color-text-muted)]">
            {t('storefront.assistant.taxIncluded')}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {isBookable ? (
            <LinkButton to={productPath} size="sm" variant="primary">
              <Icon name="CalendarCheck" size={14} />
              <span>{t('storefront.booking.reserve')}</span>
            </LinkButton>
          ) : !product.isAvailable ? (
            <span className="text-xs font-medium text-[var(--color-text-muted)]">{t('storefront.product.outOfStock')}</span>
          ) : needsOptions ? (
            <TextLink to={productPath} standalone className="text-xs">
              {t('storefront.product.viewOptions')}
            </TextLink>
          ) : (
            <Button size="sm" variant="primary" onClick={handleAdd} isLoading={isAddingToCart} disabled={added}>
              {added ? t('storefront.assistant.added') : t('storefront.product.addToCart')}
            </Button>
          )}
          {product.isAvailable && !needsOptions && !isBookable && (
            <TextLink to={productPath} standalone className="text-xs">
              {t('storefront.assistant.viewProduct')}
            </TextLink>
          )}
        </div>
        <p role="status" className="text-xs text-[var(--color-text-muted)]">
          {added ? t('storefront.assistant.addedStatus', { name: product.name }) : ''}
          {failed ? t('storefront.assistant.addFailed') : ''}
        </p>
      </div>
    </article>
  );
};
