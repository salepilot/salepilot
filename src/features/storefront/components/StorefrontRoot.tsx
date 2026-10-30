import React from 'react';
import { storePath } from '@/shared/navigation';
import { useStoreConfig, useCategories, useCart } from '@/shared/commerce';
import { ApiError } from '@/shared/api';
import { StoreUnavailable } from './StoreUnavailable';
import { firstParagraph } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { TENANT_TYPOGRAPHY } from '../hooks/store.constants';
import { StoreFooter } from '@/shared/ui/commerce/organisms/StoreFooter';
import { StoreHeader } from '@/shared/ui/commerce/organisms/StoreHeader';
import { StoreThemeProvider } from '@/shared/theme';
import { useMatch, useNavigate, Outlet, ScrollRestoration } from 'react-router-dom';
import { STORE_ROUTE } from '@/shared/navigation';
import { APP_CONTAINER_CLASSES } from '@/shared/ui/responsive.constants';

class SafeScrollRestoration extends React.Component {
  override state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  override componentDidCatch() {}
  override render() {
    if (this.state.hasError) return null;
    return <ScrollRestoration />;
  }
}

interface StorefrontRootProps {
  children?: React.ReactNode;
  /** Entrada del asistente: la aporta la capa de aplicación (las features no se importan entre sí). */
  assistantSlot?: React.ReactNode;
}

export const StorefrontRoot: React.FC<StorefrontRootProps> = ({ children, assistantSlot }) => {
  const { t } = useTranslation();
  const { data: config, error: configError } = useStoreConfig();
  const { data: categories = [] } = useCategories();
  const { cart } = useCart();
  const navigate = useNavigate();
  const categoryMatch = useMatch(`/${STORE_ROUTE.category}`);
  const activeCategory = categoryMatch?.params.slug;

  const totalCartItems = cart?.lines?.reduce((acc, item) => acc + item.quantity, 0) || 0;

  // Tienda en borrador o suspendida: no se muestra nada de ella.
  if (configError instanceof ApiError && configError.code === 'store_unavailable') {
    return <StoreUnavailable />;
  }

  return (
    <>
      <SafeScrollRestoration />
      <StoreThemeProvider
        theme={{
          primaryColor: config?.allowedThemeTokens?.primaryColor,
          accentColor: config?.allowedThemeTokens?.accentColor,
          typography: config?.allowedThemeTokens?.typography ?? TENANT_TYPOGRAPHY,
          logoUrl: config?.logoUrl,
        }}
        className="min-h-screen flex flex-col bg-[var(--color-surface)] text-[var(--color-text)]"
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[var(--primary-color)] focus:text-[var(--primary-color-contrast)] focus:rounded-lg font-medium shadow-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
        >
          {t('storefront.header.skipToContent')}
        </a>

        <StoreHeader
          businessName={config?.businessName}
          logoFallbackLabel={t('storefront.header.title')}
          cartCount={totalCartItems}
          categories={categories}
          {...(activeCategory ? { activeCategory } : {})}
          {...(config?.policies?.shipping ? { shippingNotice: firstParagraph(config.policies.shipping) } : {})}
          shippingRegionLabel={t('storefront.header.shippingRegion')}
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

        {/* Main Content */}
        <main
          id="main-content"
          tabIndex={-1}
          className={`${APP_CONTAINER_CLASSES} flex-1 pt-8 pb-28 focus:outline-none`}
        >
          {children || <Outlet />}
        </main>

        {/* Assistant Secondary Entry Slot */}
        {assistantSlot}
        
        {/* Footer */}
        <StoreFooter />
      </StoreThemeProvider>
    </>
  );
};
