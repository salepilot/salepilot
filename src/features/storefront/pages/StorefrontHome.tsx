import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { useProducts, useStoreConfig, useCategories } from '@/shared/commerce';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { HeroBanner } from '@/shared/ui/commerce/organisms/HeroBanner';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { CategoryCard } from '@/shared/ui/commerce/molecules/CategoryCard';
import { PolicyHighlight } from '@/shared/ui/commerce/molecules/PolicyHighlight';
import { StoreLogo } from '@/shared/ui/commerce/atoms/StoreLogo';
import { Skeleton } from '@/shared/ui';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { firstParagraph } from '@/shared/commerce/policies';
import { Package, RefreshCw, ShieldCheck } from 'lucide-react';
import { HOME_LIST_NAME, HERO_LOGO_IMAGE_CLASS } from '../hooks/store.constants';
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 md:grid-cols-3 md:gap-6 lg:grid-cols-4 2xl:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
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
      <HeroBanner
        title={config?.businessName || t('storefront.home.heroTitle')}
        ctaLabel={t('storefront.home.exploreButton')}
        onCta={() => {
          const firstCat = categories[0]?.slug;
          if (firstCat) navigate(storePath.category(firstCat));
          else navigate(storePath.search());
        }}
        titleRef={h1Ref}
        logo={
          <StoreLogo
            decorative
            fallbackLabel={t('storefront.header.title')}
            imageClassName={HERO_LOGO_IMAGE_CLASS}
          />
        }
      />

      {/* Categories Grid Preview */}
      {categories.length > 0 && (
        <section className="flex flex-col gap-6">
          <h2 className="text-2xl font-bold text-[var(--color-text)]">{t('storefront.home.featuredCategories')}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            {categories.map((cat) => (
              <CategoryCard
                key={cat.id}
                name={cat.name}
                count={cat.count}
                onClick={() => navigate(storePath.category(cat.slug))}
              />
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
        <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <PolicyHighlight
            icon={<Package className="w-6 h-6" />}
            title={t('storefront.home.shippingTitle')}
            text={firstParagraph(config.policies.shipping)}
          />
          <PolicyHighlight
            icon={<RefreshCw className="w-6 h-6" />}
            title={t('storefront.home.returnsTitle')}
            text={firstParagraph(config.policies.returns)}
          />
          <PolicyHighlight
            icon={<ShieldCheck className="w-6 h-6" />}
            title={t('storefront.home.warrantyTitle')}
            text={firstParagraph(config.policies.warranty)}
          />
        </section>
      )}
    </div>
  );
};
