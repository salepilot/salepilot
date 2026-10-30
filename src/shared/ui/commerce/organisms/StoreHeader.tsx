import React, { useEffect, useState } from 'react';
import { Icon } from '../../atoms/Icon';
import { IconButton } from '../../molecules/IconButton';
import { Sheet } from '../../organisms/Sheet';
import { StoreLogo } from '../atoms/StoreLogo';
import { CartIndicator } from '../molecules/CartIndicator';
import { SearchBox } from '../molecules/SearchBox';
import { CategoryMenu } from './CategoryMenu';
import { APP_CONTAINER_CLASSES, DESKTOP_NAV_MEDIA_QUERY } from '../../responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { isDevelopmentMode } from '@/shared/config/env';
import { hideDevPanelTrigger, requestDevPanelToggle } from '@/shared/config/devPanel';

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
 *
 * Responsive: en móvil/tablet la navegación vive en una hoja colapsada; desde lg
 * (1024 px) aparece la fila completa de categorías propia del header de e-commerce.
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

  // La tienda tiene menú: la entrada del panel de desarrollo vive ahí y el disparador flotante se oculta.
  useEffect(() => (isDevelopmentMode ? hideDevPanelTrigger() : undefined), []);

  const handleMobileDevPanel = () => {
    setIsMobileNavOpen(false);
    requestDevPanelToggle();
  };

  const handleMobileCategory = (slug: string) => {
    setIsMobileNavOpen(false);
    onSelectCategory(slug);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)]/95 shadow-xs backdrop-blur">
      {shippingNotice && (
        <div
          className="bg-[var(--primary-color-hover)] px-4 py-2 text-center text-xs font-medium text-[var(--primary-color-contrast)]"
          role="region"
          aria-label={shippingRegionLabel}
        >
          <span>{shippingNotice}</span>
        </div>
      )}

      <div className={APP_CONTAINER_CLASSES}>
        <div className="flex flex-wrap items-center gap-2 py-3 sm:gap-3 sm:py-4 md:flex-nowrap md:gap-4 xl:gap-6">
          <button
            type="button"
            onClick={onHome}
            className="order-1 flex min-w-0 items-center gap-3 rounded-lg p-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-color)]"
          >
            <StoreLogo businessName={businessName} fallbackLabel={logoFallbackLabel} />
          </button>

          {/* En móvil el buscador ocupa su propia fila; desde md se integra en la barra. */}
          <div className="order-3 w-full min-w-0 md:order-2 md:w-auto md:flex-1 md:max-w-lg lg:max-w-xl xl:max-w-2xl">
            <SearchBox onSearch={onSearch} />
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
            {...(isDevelopmentMode ? { onOpenDevPanel: requestDevPanelToggle } : {})}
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
            {...(isDevelopmentMode ? { onOpenDevPanel: handleMobileDevPanel } : {})}
          />
        </div>
      </Sheet>
    </header>
  );
};
