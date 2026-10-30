import React from 'react';
import { IconButton } from '../../atoms/IconButton';
import { Icon } from '../../atoms/Icon';
import { StoreLogo } from '../atoms/StoreLogo';
import { CartIndicator } from '../molecules/CartIndicator';
import { SearchBox } from '../molecules/SearchBox';
import { CategoryMenu } from './CategoryMenu';
import { useTranslation } from '@/shared/i18n';

export interface StoreHeaderCategory {
  id: string;
  name: string;
  slug: string;
}

interface StoreHeaderProps {
  businessName?: string | undefined;
  logoFallbackLabel: string;
  cartCount: number;
  categories: StoreHeaderCategory[];
  activeCategory?: string | undefined;
  /** Aviso de envíos configurado por el negocio; si falta, no se muestra franja. */
  shippingNotice?: string | undefined;
  shippingRegionLabel: string;
  onHome: () => void;
  onOpenSearch: () => void;
  onSearch: (query: string) => void;
  onCart: () => void;
  onSelectCategory: (slug: string) => void;
}

/**
 * Cabecera pública de la tienda. Compone los átomos y moléculas de comercio
 * (logo, buscador, indicador de carrito y menú de categorías) en un solo organismo.
 */
export const StoreHeader: React.FC<StoreHeaderProps> = ({
  businessName,
  logoFallbackLabel,
  cartCount,
  categories,
  activeCategory,
  shippingNotice,
  shippingRegionLabel,
  onHome,
  onOpenSearch,
  onSearch,
  onCart,
  onSelectCategory,
}) => {
  const { t } = useTranslation();

  return (
    <header className="border-b border-[var(--color-border-subtle)] sticky top-0 z-40 bg-[var(--color-surface)]/95 backdrop-blur shadow-xs">
      {shippingNotice && (
        <div
          className="bg-[var(--primary-color-hover)] text-[var(--primary-color-contrast)] text-xs py-2 px-4 text-center font-medium"
          role="region"
          aria-label={shippingRegionLabel}
        >
          <span>{shippingNotice}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center justify-between w-full md:w-auto">
          <button
            type="button"
            onClick={onHome}
            className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-color)] rounded-lg p-1 min-h-11"
          >
            <StoreLogo businessName={businessName} fallbackLabel={logoFallbackLabel} />
          </button>

          <div className="flex items-center gap-1 md:hidden">
            <IconButton
              aria-label={t('storefront.header.searchProducts')}
              variant="ghost"
              onClick={onOpenSearch}
            >
              <Icon name="Search" size="md" aria-hidden="true" />
            </IconButton>
            <CartIndicator count={cartCount} onClick={onCart} />
          </div>
        </div>

        <div className="w-full md:w-auto flex-1 max-w-lg px-2">
          <SearchBox onSearch={onSearch} />
        </div>

        <div className="hidden md:flex items-center gap-2">
          <CartIndicator count={cartCount} onClick={onCart} />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4">
        <CategoryMenu
          categories={categories}
          {...(activeCategory ? { activeCategory } : {})}
          onSelect={onSelectCategory}
        />
      </div>
    </header>
  );
};
