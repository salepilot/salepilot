import React, { useRef } from 'react';
import { storePath, STORE_ROUTE, STORE_QUERY_PARAM, useHistoryScrollRestoration } from '@/shared/navigation';
import { useStoreConfig, useCategories, useCart, usePreviewMode } from '@/shared/commerce';
import { ApiError } from '@/shared/api';
import { STORE_SUSPENDED_CODE } from '@/shared/api/client';
import { readSuspendedSeller } from '../lib/suspendedSeller';
import { StoreUnavailable } from './StoreUnavailable';
import { firstParagraph, policyPath } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { StoreFooter } from '@/shared/ui/commerce/organisms/StoreFooter';
import { StoreAnnouncementBar } from '@/shared/ui/commerce/molecules/StoreAnnouncementBar';
import { StoreHeader } from '@/shared/ui/commerce/organisms/StoreHeader';
import { CookieConsentManager } from '@/shared/consent/CookieConsentManager';
import { Link, matchPath, useLocation, useMatch, useNavigate, useSearchParams, Outlet } from 'react-router-dom';
import { ErrorState } from '@/shared/ui';
import { StoreCheckoutHeader } from './StoreCheckoutHeader';
import { APP_CONTAINER_CLASSES } from '@/shared/ui/responsive.constants';
import { useStoreAppearance } from '@/shared/storefront-theme';
import { useStoreAppearanceConfig } from '../hooks/useStoreAppearanceConfig';

interface StorefrontRootProps {
  children?: React.ReactNode;
  /** Entrada del asistente en la cabecera: la aporta la capa de aplicación. */
  /** Panel del asistente: la aporta la capa de aplicación. */
  assistantSlot?: React.ReactNode;
  /** Aísla los fallos de la ruta dentro del marco (cabecera y pie se conservan): la aporta la capa de aplicación. */
  routeBoundary?: React.ComponentType<{ children: React.ReactNode }>;
}

export const StorefrontRoot: React.FC<StorefrontRootProps> = ({ children, assistantSlot, routeBoundary: RouteBoundary }) => {
  const { t } = useTranslation();
  const { data: config, error: configError, refetch: refetchConfig } = useStoreConfig();
  const { data: categories = [] } = useCategories();
  const { cart } = useCart();
  const navigate = useNavigate();
  const isPreview = usePreviewMode();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  // La cabecera refleja `q` solo en la página de búsqueda; en otras rutas el campo arranca vacío.
  const isSearch = Boolean(matchPath(`/${STORE_ROUTE.search}`, location.pathname));
  const searchQuery = isSearch ? (searchParams.get(STORE_QUERY_PARAM) ?? '') : '';
  const isCheckout = Boolean(matchPath(`/${STORE_ROUTE.checkout}`, location.pathname));
  useHistoryScrollRestoration();
  // Color, tipografía y radio de la apariencia publicada: se fijan solo en el raíz de la tienda.
  const appearance = useStoreAppearanceConfig();
  const rootRef = useRef<HTMLDivElement>(null);
  useStoreAppearance(rootRef, appearance);
  const categoryMatch = useMatch(`/${STORE_ROUTE.category}`);
  const activeCategory = categoryMatch?.params.slug;

  const totalCartItems = cart?.lines?.reduce((acc, item) => acc + item.quantity, 0) || 0;

  // Tienda en borrador o suspendida: no se muestra nada de ella.
  if (configError instanceof ApiError && configError.code === 'store_unavailable') {
    return <StoreUnavailable />;
  }
  // Suspendida por la plataforma: «temporalmente no disponible», sin compra, y con el canal de atención del vendedor.
  if (configError instanceof ApiError && configError.code === STORE_SUSPENDED_CODE) {
    const seller = readSuspendedSeller(configError.details);
    return <StoreUnavailable {...(seller ? { seller } : {})} />;
  }

  return (
    // `force-light-theme` vuelve a declarar los alias (--color-primary…) en este mismo elemento: así toman el color
    // de la apariencia y la tienda, que no tiene modo oscuro, nunca hereda el tema del sistema.
    <div ref={rootRef} className="force-light-theme min-h-screen flex flex-col bg-[var(--color-surface)] text-[var(--color-text)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[var(--primary-color)] focus:text-[var(--primary-color-contrast)] focus:rounded-lg font-medium shadow-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
        >
          {t('storefront.header.skipToContent')}
        </a>

        <StoreAnnouncementBar text={appearance.content.announcement} label={t('storefront.announcement.label')} />

        {isCheckout ? (
          <StoreCheckoutHeader
            businessName={config?.businessName}
            logo={appearance.logo}
            logoFallbackLabel={t('storefront.header.title')}
          />
        ) : (
          <StoreHeader
            businessName={config?.businessName}
            logoFallbackLabel={t('storefront.header.title')}
            logo={appearance.logo}
            cartCount={totalCartItems}
            categories={categories}
            {...(activeCategory ? { activeCategory } : {})}
            {...(config?.policies?.shipping ? { shippingNotice: firstParagraph(config.policies.shipping) } : {})}
            shippingPolicyHref={policyPath('shipping')}
            shippingRegionLabel={t('storefront.header.shippingRegion')}
            searchQuery={searchQuery}
            onHome={() => navigate(storePath.home())}
            onOpenSearch={() => navigate(storePath.search())}
            onSearch={(q) => navigate(storePath.search(q))}
            onCart={() => navigate(storePath.cart())}
            onSelectCategory={(slug) => {
              if (!slug) {
                navigate(storePath.home());
              } else {
                navigate(storePath.category(slug));
              }
            }}
          />
        )}

        {/* Fallo al cargar la configuración (red o servidor): aviso con reintento y requestId, sin ocultar la tienda (R10-TI-05). */}
        {configError && !config && (
          <div className={`${APP_CONTAINER_CLASSES} pt-4`}>
            <ErrorState title={t('storefront.config.loadError')} error={configError} onRetry={() => void refetchConfig()} />
          </div>
        )}

        {/* Main Content */}
        <main
          id="main-content"
          tabIndex={-1}
          className={`${APP_CONTAINER_CLASSES} flex-1 pt-8 pb-28 focus:outline-none`}
        >
          {RouteBoundary ? <RouteBoundary>{children || <Outlet />}</RouteBoundary> : children || <Outlet />}
        </main>

        {/* Asistente: no se muestra dentro del checkout para no sacar a la persona del pago. */}
        {!isCheckout && assistantSlot}
        
        {/* Footer */}
        <StoreFooter />

        {/* Cookies (T6): no en la vista previa del editor, que ni navega ni mide. */}
        {!isPreview && (
          <CookieConsentManager
            {...(config?.policies?.privacy?.trim()
              ? {
                  policyLink: (
                    <Link to={policyPath('privacy')} className="font-medium text-[var(--color-primary)] underline underline-offset-2">
                      {t('storefront.footer.privacy')}
                    </Link>
                  ),
                }
              : {})}
          />
        )}
    </div>
  );
};
