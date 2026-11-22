import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { StoreAppearanceImage } from '@/shared/storefront-theme';
import { Icon } from '../../atoms/Icon';
import { IconButton } from '../../molecules/IconButton';
import { Sheet } from '../../organisms/Sheet';
import { StoreLogo } from '../atoms/StoreLogo';
import { CartIndicator } from '../molecules/CartIndicator';
import { SearchBox } from '../molecules/SearchBox';
import { CategoryMenu } from './CategoryMenu';
import { APP_CONTAINER_CLASSES, DESKTOP_NAV_MEDIA_QUERY } from '../../responsive.constants';
import { useTranslation } from '@/shared/i18n';

export interface StoreHeaderCategory {
  id: string;
  name: string;
  slug: string;
}

interface StoreHeaderProps {
  businessName?: string | undefined;
  logoFallbackLabel: string;
  /** Logo del negocio (de la apariencia publicada); sin él se muestra el nombre. */
  logo?: StoreAppearanceImage | null | undefined;
  cartCount: number;
  categories: StoreHeaderCategory[];
  activeCategory?: string | undefined;
  /** Aviso de envíos configurado por el negocio; si falta, no se muestra franja. */
  shippingNotice?: string | undefined;
  /** Enlace a la política completa; el aviso de la franja se recorta a una línea. */
  shippingPolicyHref?: string | undefined;
  shippingRegionLabel: string;
  onHome: () => void;
  onOpenSearch: () => void;
  onSearch: (query: string) => void;
  /** Búsqueda vigente en la dirección (`q`): el campo de la cabecera la refleja y es la única caja desde `md`. */
  searchQuery?: string | undefined;
  onCart: () => void;
  onSelectCategory: (slug: string) => void;
  /** Entrada del asistente (u otra acción) junto al carrito. */
  assistantSlot?: React.ReactNode;
}

/**
 * Cabecera pública de la tienda. Compone los átomos y moléculas de comercio
 * (logo, buscador, indicador de carrito y menú de categorías) en un solo organismo.
 *
 * Responsive: en móvil/tablet la navegación vive en una hoja colapsada; desde lg
 * (1024 px) aparece la fila completa de categorías propia del header de e-commerce.
 */
export const StoreHeader: React.FC<StoreHeaderProps> = ({
  businessName,
  logoFallbackLabel,
  logo,
  cartCount,
  categories,
  activeCategory,
  shippingNotice,
  shippingPolicyHref,
  shippingRegionLabel,
  onHome,
  onOpenSearch,
  onSearch,
  searchQuery = '',
  onCart,
  onSelectCategory,
  assistantSlot,
}) => {
  const { t } = useTranslation();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  // Si se amplía la ventana hasta el layout de escritorio, la hoja móvil deja de ser
  // necesaria: cerrarla evita un diálogo abierto e invisible detrás del header completo.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia(DESKTOP_NAV_MEDIA_QUERY);
    const closeNavOnDesktop = () => {
      if (mediaQuery.matches) setIsMobileNavOpen(false);
    };
    closeNavOnDesktop();
    mediaQuery.addEventListener('change', closeNavOnDesktop);
    return () => mediaQuery.removeEventListener('change', closeNavOnDesktop);
  }, []);

  const handleMobileCategory = (slug: string) => {
    setIsMobileNavOpen(false);
    onSelectCategory(slug);
  };

  return (
    <>
      {shippingNotice && (
        <div
          className="bg-[var(--primary-color-hover)] px-4 py-2 text-center text-xs font-medium text-[var(--primary-color-contrast)]"
          role="region"
          aria-label={shippingRegionLabel}
        >
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-2">
            <span className="min-w-0 truncate" title={shippingNotice}>
              {shippingNotice}
            </span>
            {shippingPolicyHref && (
              <Link
                to={shippingPolicyHref}
                className="shrink-0 rounded-sm font-semibold underline underline-offset-2 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-color-contrast)]"
              >
                {t('storefront.header.shippingPolicyLink')}
              </Link>
            )}
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)]/95 shadow-xs backdrop-blur">
        <div className={APP_CONTAINER_CLASSES}>
        <div className="flex flex-wrap items-center gap-2 py-3 sm:gap-3 sm:py-4 md:flex-nowrap md:gap-4 xl:gap-6">
          <button
            type="button"
            onClick={onHome}
            className="order-1 flex min-w-0 shrink-0 items-center gap-3 rounded-lg p-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-color)]"
          >
            <StoreLogo businessName={businessName} fallbackLabel={logoFallbackLabel} image={logo} />
          </button>

          {/* En móvil se busca desde el icono (una sola entrada); desde md el campo se integra en la barra. */}
          <div className="order-3 hidden w-full min-w-0 md:order-2 md:block md:w-auto md:flex-1 md:max-w-lg lg:max-w-xl xl:max-w-2xl">
            <SearchBox key={searchQuery} initialValue={searchQuery} onSearch={onSearch} />
          </div>

          <div className="order-2 ml-auto flex shrink-0 items-center gap-1 sm:gap-2 md:order-3">
            <IconButton
              aria-label={t('storefront.header.searchProducts')}
              variant="ghost"
              className="md:hidden"
              onClick={onOpenSearch}
            >
              <Icon name="Search" size="md" />
            </IconButton>

            <IconButton
              aria-label={t('storefront.header.openMenu')}
              aria-expanded={isMobileNavOpen}
              aria-haspopup="dialog"
              variant="ghost"
              className="lg:hidden"
              onClick={() => setIsMobileNavOpen(true)}
            >
              <Icon name="Menu" size="md" />
            </IconButton>

            {assistantSlot}
            <CartIndicator count={cartCount} onClick={onCart} />
          </div>
        </div>
      </div>

      {/* Header completo de e-commerce: navegación por categorías desde lg. */}
      <div className="hidden lg:block">
        <div className={APP_CONTAINER_CLASSES}>
          <CategoryMenu
            categories={categories}
            {...(activeCategory ? { activeCategory } : {})}
            onSelect={onSelectCategory}
          />
        </div>
      </div>

      <Sheet
        isOpen={isMobileNavOpen}
        onClose={() => setIsMobileNavOpen(false)}
        title={t('storefront.header.categoriesNav')}
        ariaLabel={t('storefront.header.categoriesNav')}
        position="right"
      >
        <div className="lg:hidden">
          <CategoryMenu
            categories={categories}
            {...(activeCategory ? { activeCategory } : {})}
            onSelect={handleMobileCategory}
            orientation="vertical"
          />
        </div>
        </Sheet>
      </header>
    </>
  );
};
