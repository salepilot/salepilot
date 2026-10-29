import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { useProducts, useStoreConfig, useCategories } from '@/shared/commerce';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { Skeleton } from '@/shared/ui';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { firstParagraph } from '@/shared/commerce/policies';
import { FolderOpen, Package, RefreshCw, ShieldCheck } from 'lucide-react';
import { HOME_LIST_NAME, HERO_LOGO_IMAGE_CLASS } from '../hooks/store.constants';
import { StoreLogo } from '../components/StoreLogo';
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
    analytics.track(STORE_EVENTS.viewItemList, { list_name: HOME_LIST_NAME });
  }, [config, t]);

  if (isLoading) {
    return (
      <div className="space-y-8" aria-busy="true" aria-label={t('common.loading')}>
        <div className="space-y-3">
          <Skeleton className="h-10 w-72 rounded-xl" />
          <Skeleton className="h-5 w-full max-w-sm rounded-lg" />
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
        error={error}
        onRetry={() => refetch()}
        actionLabel={t('common.retry')}
      />
    );
  }

  const products = productsData?.items || [];

  return (
    <div className="flex flex-col gap-12">
      {/* Hero Welcome Section */}
      <section className="bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-color-hover)] text-[var(--primary-color-contrast)] rounded-3xl p-8 md:p-12 flex flex-col items-start gap-4 shadow-lg">
        <StoreLogo
          decorative
          fallbackLabel={t('storefront.header.title')}
          imageClassName={HERO_LOGO_IMAGE_CLASS}
        />
        <h1 ref={h1Ref} tabIndex={-1} className="text-3xl md:text-5xl font-extrabold tracking-tight outline-none">
          {config?.businessName || t('storefront.home.heroTitle')}
        </h1>
        <button
          onClick={() => {
            const firstCat = categories[0]?.slug;
            if (firstCat) navigate(storePath.category(firstCat));
            else navigate(storePath.search());
          }}
          className="mt-2 bg-[var(--primary-color-contrast)] text-[var(--primary-color)] font-bold px-6 py-3 rounded-xl shadow hover:opacity-90 transition-opacity"
        >
          {t('storefront.home.exploreButton')}
        </button>
      </section>

      {/* Categories Grid Preview */}
      {categories.length > 0 && (
        <section className="flex flex-col gap-6">
          <h2 className="text-2xl font-bold text-[var(--color-text)]">{t('storefront.home.featuredCategories')}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => navigate(storePath.category(cat.slug))}
                className="border border-[var(--color-border)] rounded-2xl p-4 text-center bg-[var(--color-surface-subtle)] hover:bg-[var(--primary-color-light)] hover:border-[var(--primary-color)] transition-all flex flex-col items-center gap-2 group"
              >
                <FolderOpen aria-hidden="true" className="w-7 h-7 text-[var(--primary-color)] group-hover:scale-110 transition-transform" />
                <span className="font-semibold text-sm text-[var(--color-text)] group-hover:text-[var(--primary-color)]">{cat.name}</span>
                <span className="text-xs text-[var(--color-text-subtle)]">{t('storefront.home.itemsCount', { count: cat.count })}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Featured Products Section */}
      <section className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-[var(--color-text)]">{t('storefront.home.featuredProducts')}</h2>
          <span className="text-sm text-[var(--color-text-muted)]">{t('storefront.home.productsCount', { count: products.length })}</span>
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
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-[var(--color-surface-subtle)] rounded-2xl p-8 border">
          <div className="flex flex-col gap-2">
            <Package aria-hidden="true" className="w-6 h-6 text-[var(--primary-color)]" />
            <h3 className="font-bold text-[var(--color-text)]">{t('storefront.home.shippingTitle')}</h3>
            <p className="text-sm text-[var(--color-text-muted)]">{firstParagraph(config.policies.shipping)}</p>
          </div>
          <div className="flex flex-col gap-2">
            <RefreshCw aria-hidden="true" className="w-6 h-6 text-[var(--primary-color)]" />
            <h3 className="font-bold text-[var(--color-text)]">{t('storefront.home.returnsTitle')}</h3>
            <p className="text-sm text-[var(--color-text-muted)]">{firstParagraph(config.policies.returns)}</p>
          </div>
          <div className="flex flex-col gap-2">
            <ShieldCheck aria-hidden="true" className="w-6 h-6 text-[var(--primary-color)]" />
            <h3 className="font-bold text-[var(--color-text)]">{t('storefront.home.warrantyTitle')}</h3>
            <p className="text-sm text-[var(--color-text-muted)]">{firstParagraph(config.policies.warranty)}</p>
          </div>
        </section>
      )}
    </div>
  );
};
