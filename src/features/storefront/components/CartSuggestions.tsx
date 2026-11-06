import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { useProducts } from '@/shared/commerce/hooks';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { ProductCard } from '@/shared/ui/commerce/organisms/ProductCard';
import { useStoreAppearanceConfig } from '../hooks/useStoreAppearanceConfig';

/** Cuántos productos del catálogo se sugieren bajo el carrito vacío. */
export const CART_SUGGESTIONS_LIMIT = 4;

/**
 * Productos reales del catálogo bajo el carrito vacío. Es contenido secundario: si el negocio lo apaga, si todavía
 * carga, si falla o si no hay productos disponibles, no se pinta nada y el estado vacío queda como estaba.
 */
export const CartSuggestions: React.FC = () => {
  const { t } = useTranslation();
  const appearance = useStoreAppearanceConfig();
  const enabled = appearance.cart.showSuggestions;
  const { data } = useProducts();

  const products = (data?.items ?? []).filter((product) => product.isAvailable).slice(0, CART_SUGGESTIONS_LIMIT);
  if (!enabled || products.length === 0) return null;

  return (
    <section aria-labelledby="cart-suggestions-title" className="space-y-4 border-t pt-8">
      <h2 id="cart-suggestions-title" className="text-xl font-bold text-[var(--color-text)]">
        {t('storefront.cart.suggestionsTitle')}
      </h2>
      <div className={RESPONSIVE_GRID.storeCatalog}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
};
