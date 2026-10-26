import React, { useEffect } from 'react';
import { useStoreConfig, useCategories, useCart } from '@/shared/commerce';
import { StoreFooter } from '@/shared/ui/commerce/organisms/StoreFooter';
import { CategoryMenu } from '@/shared/ui/commerce/organisms/CategoryMenu';
import { SearchBox } from '@/shared/ui/commerce/molecules/SearchBox';
import { applyTenantStyles, validateHexColor } from '@/shared/theme/tenant';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AssistantProvider, AssistantConnector } from '@/features/assistant';

export const StorefrontRoot: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data: config } = useStoreConfig();
  const { data: categories = [] } = useCategories();
  const { cart } = useCart();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeCategory = searchParams.get('category') || undefined;

  useEffect(() => {
    if (config) {
      const primary = validateHexColor(config.allowedThemeTokens?.primaryColor);
      applyTenantStyles({
        primaryColor: primary || '#2563eb',
        typography: 'system',
      });
    }
  }, [config]);

  const totalCartItems = cart?.lines?.reduce((acc, item) => acc + item.quantity, 0) || 0;

  return (
    <AssistantProvider>
      <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
        {/* Policy Announcement Banner */}
        {config?.policies?.shipping && (
          <div className="bg-blue-900 text-white text-xs py-2 px-4 text-center font-medium" role="region" aria-label="Información de envíos">
            <span>{config.policies.shipping}</span>
          </div>
        )}

        {/* Header */}
        <header className="border-b sticky top-0 z-40 bg-white/95 backdrop-blur shadow-xs">
          <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center justify-between w-full md:w-auto">
              <button
                onClick={() => navigate('/')}
                className="flex items-center gap-3 text-left focus:outline-none focus:ring-2 focus:ring-blue-600 rounded-lg p-1"
              >
                {config?.logoUrl ? (
                  <img src={config.logoUrl} alt={config.businessName} className="h-8 w-auto object-contain" />
                ) : (
                  <span className="font-bold text-xl tracking-tight text-gray-900">{config?.businessName || 'Tienda'}</span>
                )}
              </button>

              {/* Mobile Cart / Assistant indicator */}
              <div className="flex items-center gap-3 md:hidden">
                <button
                  onClick={() => navigate('/search')}
                  className="p-2 text-gray-700 hover:text-blue-600"
                  aria-label="Buscar"
                >
                  🔍
                </button>
                <div className="relative flex items-center text-sm font-medium text-gray-700">
                  🛒 ({totalCartItems})
                </div>
              </div>
            </div>

            <div className="w-full md:w-auto flex-1 max-w-lg px-2">
              <SearchBox
                onSearch={(q) => {
                  navigate(`/search?q=${encodeURIComponent(q)}`);
                }}
              />
            </div>

            <div className="hidden md:flex items-center gap-6">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 bg-gray-50 border px-3 py-1.5 rounded-full">
                <span>🛒 Carrito:</span>
                <span className="font-bold text-blue-600">{totalCartItems} items</span>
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
                  navigate('/');
                } else {
                  navigate(`/c/${slug}`);
                }
              }}
            />
          </div>
        </header>

        {/* Main Content */}
        <main id="main-content" tabIndex={-1} className="flex-1 max-w-7xl mx-auto w-full px-4 py-8 focus:outline-none">
          {children}
        </main>

        {/* Assistant Secondary Entry Slot */}
        <AssistantConnector />

        {/* Footer */}
        <StoreFooter />
      </div>
    </AssistantProvider>
  );
};
