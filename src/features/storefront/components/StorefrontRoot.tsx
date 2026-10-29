import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { useStoreConfig, useCategories, useCart } from '@/shared/commerce';
import { ApiError } from '@/shared/api';
import { StoreUnavailable } from './StoreUnavailable';
import { firstParagraph } from '@/shared/commerce/policies';
import { Search, ShoppingCart } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { TENANT_TYPOGRAPHY } from '../hooks/store.constants';
import { StoreFooter } from '@/shared/ui/commerce/organisms/StoreFooter';
import { CategoryMenu } from '@/shared/ui/commerce/organisms/CategoryMenu';
import { SearchBox } from '@/shared/ui/commerce/molecules/SearchBox';
import { applyTenantStyles, resetTenantStyles, validateHexColor } from '@/shared/theme/tenant';
import { useMatch, useNavigate, Outlet, ScrollRestoration } from 'react-router-dom';
import { STORE_ROUTE } from '@/shared/navigation';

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
  const storeThemeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const themeRoot = storeThemeRef.current;
    if (!themeRoot) return;

    resetTenantStyles(themeRoot);
    if (!config) {
      delete themeRoot.dataset.customTheme;
      return;
    }

    const primary = validateHexColor(config.allowedThemeTokens?.primaryColor);
    const secondary = validateHexColor(config.allowedThemeTokens?.accentColor);

    if (primary) {
      themeRoot.dataset.customTheme = '';
    } else {
      delete themeRoot.dataset.customTheme;
    }

    if (primary || secondary) {
      applyTenantStyles(
        {
          ...(primary ? { primaryColor: primary } : {}),
          ...(secondary ? { secondaryColor: secondary } : {}),
          typography: TENANT_TYPOGRAPHY,
        },
        themeRoot
      );
    }
  }, [config]);

  const totalCartItems = cart?.lines?.reduce((acc, item) => acc + item.quantity, 0) || 0;
  const itemsLabel = totalCartItems === 1 ? t('storefront.header.cartItemsOne') : t('storefront.header.cartItemsMany', { count: totalCartItems });
  const cartAria = totalCartItems === 1 ? t('storefront.header.cartAriaOne') : t('storefront.header.cartAriaMany', { count: totalCartItems });
  const cartStatus = totalCartItems === 1 ? t('storefront.header.cartStatusOne') : t('storefront.header.cartStatusMany', { count: totalCartItems });

  // Tienda en borrador o suspendida: no se muestra nada de ella.
  if (configError instanceof ApiError && configError.code === 'store_unavailable') {
    return <StoreUnavailable />;
  }

  return (
    <>
      <SafeScrollRestoration />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[var(--color-primary)] focus:text-[var(--color-primary-contrast)] focus:rounded-lg font-medium shadow-lg focus:outline-none focus:ring-2 focus:ring-white"
      >
        {t('storefront.header.skipToContent')}
      </a>
      <div
        ref={storeThemeRef}
        data-store-theme=""
        className="min-h-screen flex flex-col bg-[var(--color-surface)] text-[var(--color-text)]"
      >
        {/* Policy Announcement Banner */}
        {config?.policies?.shipping && (
          <div className="bg-[var(--color-primary-hover)] text-white text-xs py-2 px-4 text-center font-medium" role="region" aria-label={t('storefront.header.shippingRegion')}>
            <span>{firstParagraph(config.policies.shipping)}</span>
          </div>
        )}

        {/* Header */}
        <header className="border-b sticky top-0 z-40 bg-[var(--color-surface)]/95 backdrop-blur shadow-xs">
          <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center justify-between w-full md:w-auto">
              <button
                onClick={() => navigate(storePath.home())}
                className="flex items-center gap-3 text-left focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] rounded-lg p-1 min-h-[44px]"
              >
                {config?.logoUrl ? (
                  <img src={config.logoUrl} alt={config.businessName} className="h-8 w-auto object-contain" />
                ) : (
                  <span className="font-bold text-xl tracking-tight text-[var(--color-text)]">{config?.businessName || t('storefront.header.title')}</span>
                )}
              </button>

              {/* Mobile Cart / Assistant indicator */}
              <div className="flex items-center gap-3 md:hidden">
                <button
                  onClick={() => navigate(storePath.search())}
                  className="p-2.5 text-[var(--color-text)] hover:text-[var(--color-primary)] min-h-[44px] min-w-[44px] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] rounded-lg"
                  aria-label={t('storefront.header.searchProducts')}
                >
                  <Search aria-hidden="true" className="w-5 h-5" />
                </button>
                <button
                  onClick={() => navigate(storePath.cart())}
                  className="relative flex items-center p-2 text-sm font-medium text-[var(--color-text)] hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] rounded-lg min-h-[44px] min-w-[44px]"
                  aria-label={cartAria}
                >
                  <ShoppingCart aria-hidden="true" className="w-5 h-5" />
                  <span className="ml-1 font-bold text-[var(--color-primary)]">({totalCartItems})</span>
                  <span className="sr-only" aria-live="polite" aria-atomic="true">
                    {cartStatus}
                  </span>
                </button>
              </div>
            </div>

            <div className="w-full md:w-auto flex-1 max-w-lg px-2">
              <SearchBox
                onSearch={(q) => {
                  navigate(storePath.search(q));
                }}
              />
            </div>

            <div className="hidden md:flex items-center gap-6">
              <div
                tabIndex={0}
                role="status"
                aria-live="polite"
                aria-atomic="true"
                aria-label={t('storefront.header.cartRegion', { items: itemsLabel })}
                className="flex items-center gap-2 text-sm font-medium text-[var(--color-text)] bg-[var(--color-surface-subtle)] border px-3.5 py-2 rounded-full min-h-[44px] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              >
                <ShoppingCart aria-hidden="true" className="w-4 h-4" />
                <span>{t('storefront.header.cartLabel')}</span>
                <span className="font-bold text-[var(--color-primary)]">{itemsLabel}</span>
              </div>
            </div>
          </div>

          {/* Category Navigation Bar */}
          <div className="max-w-7xl mx-auto px-4">
            <CategoryMenu
              categories={categories}
              activeCategory={activeCategory}
              onSelect={(slug) => {
                if (!slug) {
                  navigate(storePath.home());
                } else {
                  navigate(storePath.category(slug));
                }
              }}
            />
          </div>
        </header>

        {/* Main Content */}
        <main id="main-content" tabIndex={-1} className="flex-1 max-w-7xl mx-auto w-full px-4 pt-8 pb-28 focus:outline-none">
          {children || <Outlet />}
        </main>

        {/* Assistant Secondary Entry Slot */}
        {assistantSlot}
        
        {/* Footer */}
        <StoreFooter />
      </div>
    </>
  );
};
