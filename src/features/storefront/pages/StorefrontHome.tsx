import React, { useEffect, useRef } from 'react';
import { useProducts, useStoreConfig, useCategories } from '@/shared/commerce';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { Skeleton } from '@/shared/ui';
import { analytics } from '@/shared/analytics';
import { useNavigate } from 'react-router-dom';

import { useTranslation } from '@/shared/i18n';

export const StorefrontHome: React.FC = () => {
  const { t } = useTranslation();
  const { data: config } = useStoreConfig();
  const { data: categories = [] } = useCategories();
  const { data: productsData, isLoading, error, refetch } = useProducts({ sort: 'popular' });
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    document.title = `${config?.businessName || t('storefront.header.title')} - ${t('storefront.home.heroTitle')}`;
    h1Ref.current?.focus();
    analytics.track('view_item_list', { list_name: 'inicio_destacados' });
  }, [config, t]);

  if (isLoading) {
    return (
      <div className="space-y-8" aria-busy="true" aria-label={t('common.loading')}>
        <div className="space-y-3">
          <Skeleton className="h-10 w-72 rounded-xl" />
          <Skeleton className="h-5 w-96 rounded-lg" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-64 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <ResultStates
        type="error"
        title={t('errors.generic')}
        description={t('errors.network')}
        onRetry={() => refetch()}
        actionLabel={t('common.retry')}
      />
    );
  }

  const products = productsData?.items || [];

  return (
    <div className="flex flex-col gap-12">
      {/* Hero Welcome Section */}
      <section className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-3xl p-8 md:p-12 flex flex-col items-start gap-4 shadow-lg">
        <h1 ref={h1Ref} tabIndex={-1} className="text-3xl md:text-5xl font-extrabold tracking-tight outline-none">
          {config?.businessName || t('storefront.home.heroTitle')}
        </h1>
        <p className="text-blue-100 max-w-xl text-base md:text-lg leading-relaxed">
          {config?.policies?.shipping || t('storefront.product.policies.shipping')}
        </p>
        <button
          onClick={() => {
            const firstCat = categories[0]?.slug;
            if (firstCat) navigate(`/c/${firstCat}`);
            else navigate('/search');
          }}
          className="mt-2 bg-white text-blue-900 font-bold px-6 py-3 rounded-xl shadow hover:bg-blue-50 transition-colors"
        >
          {t('storefront.home.exploreButton')}
        </button>
      </section>

      {/* Categories Grid Preview */}
      {categories.length > 0 && (
        <section className="flex flex-col gap-6">
          <h2 className="text-2xl font-bold text-gray-900">{t('storefront.home.featuredCategories')}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => navigate(`/c/${cat.slug}`)}
                className="border rounded-2xl p-4 text-center bg-gray-50 hover:bg-blue-50 hover:border-blue-300 transition-all flex flex-col items-center gap-2 group"
              >
                <span className="text-2xl group-hover:scale-110 transition-transform">📂</span>
                <span className="font-semibold text-sm text-gray-800 group-hover:text-blue-700">{cat.name}</span>
                <span className="text-xs text-gray-400">{t('storefront.home.itemsCount', { count: cat.count })}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Featured Products Section */}
      <section className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">{t('storefront.home.featuredProducts')}</h2>
          <span className="text-sm text-gray-500">{t('storefront.home.productsCount', { count: products.length })}</span>
        </div>

        {products.length === 0 ? (
          <ResultStates
            type="no-results"
            title={t('storefront.home.noProducts')}
            description={t('storefront.home.noProductsDesc')}
          />
        ) : (
          <ProductGrid products={products} priorityCount={4} />
        )}
      </section>

      {/* Policy highlights */}
      {config?.policies && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-gray-50 rounded-2xl p-8 border">
          <div className="flex flex-col gap-2">
            <span className="text-xl">📦</span>
            <h3 className="font-bold text-gray-900">{t('storefront.home.shippingTitle')}</h3>
            <p className="text-sm text-gray-600">{config.policies.shipping || t('storefront.product.policies.shipping')}</p>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xl">🔄</span>
            <h3 className="font-bold text-gray-900">{t('storefront.home.returnsTitle')}</h3>
            <p className="text-sm text-gray-600">{config.policies.returns || t('storefront.product.policies.returns')}</p>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xl">🛡️</span>
            <h3 className="font-bold text-gray-900">{t('storefront.home.warrantyTitle')}</h3>
            <p className="text-sm text-gray-600">{config.policies.warranty || t('storefront.product.policies.warranty')}</p>
          </div>
        </section>
      )}
    </div>
  );
};
