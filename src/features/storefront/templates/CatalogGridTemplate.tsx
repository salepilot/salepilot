import React, { useEffect } from 'react';
import { storePath } from '@/shared/navigation';
import { useCategories, useStoreConfig } from '@/shared/commerce';
import { CatalogListingLayout } from '@/shared/ui/commerce/templates/CatalogListingLayout';
import type { FilterFacet } from '@/shared/ui/commerce/organisms/FiltersPanel';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { BannersBlock } from '@/shared/ui/commerce/organisms/BannersBlock';
import { CategoryCard } from '@/shared/ui/commerce/molecules/CategoryCard';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { useCatalogListing } from '../hooks/useCatalogListing';
import { useListingSearchParams } from '../hooks/useListingSearchParams';
import { ExtensionSlot } from '../components/ExtensionSlot';
import { StorefrontPolicyHighlights } from '../components/StorefrontPolicyHighlights';
import { usePreviewMode } from '@/shared/commerce';
import { useStoreAppearanceConfig } from '../hooks/useStoreAppearanceConfig';
import { useNavigate } from 'react-router-dom';
import type { StoreSectionKey } from '@/shared/storefront-theme';
import { HOME_LIST_NAME, STORE_SEARCH_PARAMS } from '../hooks/store.constants';

export const CatalogGridTemplate: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isPreview = usePreviewMode();
  const appearance = useStoreAppearanceConfig();
  const { data: config } = useStoreConfig();
  const { data: categories = [] } = useCategories();
  const { sort, q, filters, setSort, toggleFilter, clearFilters } = useListingSearchParams();
  const listing = useCatalogListing({ q: q || undefined, sort, filters }, { list_name: HOME_LIST_NAME });
  const title = t('storefront.home.catalogTitle');
  const hasFilters = Object.values(filters).some((values) => values.length > 0);
  const facets: FilterFacet[] =
    isPreview && categories.length > 0
      ? [
          {
            key: STORE_SEARCH_PARAMS.category,
            name: t('storefront.home.featuredCategories'),
            options: categories.map((category) => ({
              value: category.slug,
              label: category.name,
              count: category.count,
            })),
          },
        ]
      : listing.facets;

  useEffect(() => {
    document.title = `${title} | ${config?.businessName || t('storefront.header.title')}`;
  }, [config?.businessName, t, title]);

  const renderSection: Partial<Record<StoreSectionKey, () => React.ReactNode>> = {
    featured: () => (
      <CatalogListingLayout
        key="featured"
        title={title}
        loadingLabel={t('storefront.catalog.loadingCategory')}
        errorTitle={t('storefront.home.catalogLoadError')}
        products={listing.products}
        facets={facets}
        isLoading={listing.isLoading}
        isRefreshing={listing.isRefreshing}
        error={listing.error}
        hasNextPage={listing.hasNextPage}
        isFetchingNextPage={listing.isFetchingNextPage}
        onRetry={() => void listing.refetch()}
        onLoadMore={() => void listing.fetchNextPage()}
        sort={sort}
        onSortChange={setSort}
        activeFilters={filters}
        onFilterChange={toggleFilter}
        onClearFilters={clearFilters}
        emptyState={
          <ResultStates
            type="no-results"
            title={t('storefront.home.catalogNoProducts')}
            description={t('storefront.home.catalogNoProductsDesc')}
            actionLabel={t('storefront.home.catalogEmptyAction')}
            onRetry={() => {
              if (hasFilters && !q) {
                clearFilters();
                return;
              }
              const firstCategory = categories[0]?.slug;
              navigate(firstCategory ? storePath.category(firstCategory) : storePath.search());
            }}
          />
        }
        focusHeading={!isPreview}
      />
    ),
    banners: () => <BannersBlock key="banners" items={appearance.banners} />,
    categories: () =>
      categories.length > 0 && (
        <section key="categories" className="space-y-5">
          <h2 className="text-2xl font-bold text-[var(--color-text)]">{t('storefront.home.featuredCategories')}</h2>
          <div className={RESPONSIVE_GRID.storeCategories}>
            {categories.map((category) => (
              <CategoryCard
                key={category.id}
                name={category.name}
                count={category.count}
                image={category.image ?? null}
                variant="tile"
                href={storePath.category(category.slug)}
              />
            ))}
          </div>
        </section>
      ),
    policies: () => <StorefrontPolicyHighlights key="policies" />,
  };

  return (
    <div className="flex flex-col gap-10">
      {appearance.sections
        .filter((section) => section.enabled)
        .map((section) => renderSection[section.key]?.() ?? null)}
      <ExtensionSlot slot="home_end" />
    </div>
  );
};
