import React, { useState } from 'react';
import { storePath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
import { Button, Skeleton } from '@/shared/ui';
import { useCart, useProduct } from '@/shared/commerce';
import { useTranslation } from '@/shared/i18n';

interface AssistantProductCardProps {
  productId: string;
}

/**
 * Tarjeta de un producto que el asistente recomienda. Los datos (precio, imagen, disponibilidad)
 * se leen del catálogo real; el asistente solo aporta el id. Agregar al carrito es siempre una
 * acción explícita de la persona.
 */
export const AssistantProductCard: React.FC<AssistantProductCardProps> = ({ productId }) => {
  const { t } = useTranslation();
  const { data: product, isLoading } = useProduct(productId);
  const { addToCart, isAddingToCart } = useCart();
  const [added, setAdded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (isLoading) {
    return <Skeleton className="h-24 w-full rounded-xl" />;
  }
  // Si el id no existe en el catálogo, no se muestra nada: el asistente no puede inventar productos.
  if (!product) return null;

  // Con varias variantes (talla, color…) la persona debe elegir en la ficha; no se asume una por ella.
  const needsOptions = product.variants.length > 1;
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
        <img src={product.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" loading="lazy" />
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
          {!product.isAvailable ? (
            <span className="text-xs font-medium text-[var(--color-text-muted)]">{t('storefront.product.outOfStock')}</span>
          ) : needsOptions ? (
            <Link to={productPath} className="inline-flex min-h-[44px] items-center text-xs font-semibold underline text-[var(--color-primary)]">
              {t('storefront.product.viewOptions')}
            </Link>
          ) : (
            <Button size="sm" variant="primary" onClick={handleAdd} isLoading={isAddingToCart} disabled={added}>
              {added ? t('storefront.assistant.added') : t('storefront.product.addToCart')}
            </Button>
          )}
          {product.isAvailable && !needsOptions && (
            <Link to={productPath} className="inline-flex min-h-[44px] items-center text-xs underline text-[var(--color-primary)]">
              {t('storefront.assistant.viewProduct')}
            </Link>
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
