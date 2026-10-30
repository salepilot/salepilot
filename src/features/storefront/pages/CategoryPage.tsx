import React, { useRef } from 'react';
import { storePath, useBackNavigation } from '@/shared/navigation';
import { useParams } from 'react-router-dom';
import { useCategories } from '@/shared/commerce';
import { Button, Icon } from '@/shared/ui';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { Breadcrumbs } from '@/shared/ui/commerce/molecules/Breadcrumbs';
import { CatalogListingLayout } from '@/shared/ui/commerce/templates/CatalogListingLayout';
import { useTranslation } from '@/shared/i18n';
import { useCatalogListing } from '../hooks/useCatalogListing';
import { useListingSearchParams } from '../hooks/useListingSearchParams';

export const CategoryPage: React.FC = () => {
  const { t } = useTranslation();
  const { slug = '' } = useParams<{ slug: string }>();
  const { goBack } = useBackNavigation();
  const { data: categories = [], isSuccess: categoriesLoaded } = useCategories();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { sort, filters, setSort, toggleFilter, clearFilters } = useListingSearchParams();

  const categoryName = categories.find((category) => category.slug === slug)?.name ?? (slug || t('storefront.catalog.categoryFallback'));
  const listing = useCatalogListing({ category: slug, sort, filters }, { category: slug });

  // Con la lista de categorías cargada, un slug que no está en ella no existe.
  const isUnknownCategory = categoriesLoaded && !categories.some((category) => category.slug === slug);
  const hasFilters = Object.values(filters).some((values) => values.length > 0);
  useRouteFocusAndTitle(isUnknownCategory ? t('storefront.category.notFoundTitle') : t('storefront.catalog.pageTitle', { name: categoryName }), headingRef);

  if (isUnknownCategory) {
    return (
      <div className="max-w-3xl mx-auto text-center py-16 px-4 space-y-4">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] focus:outline-none">
          {t('storefront.category.notFoundTitle')}
        </h1>
        <p className="text-[var(--color-text-muted)]">{t('storefront.category.notFoundDescription')}</p>
        <Button variant="primary" onClick={() => goBack(storePath.home())}>
          <Icon name="ArrowLeft" size={16} />
          <span>{t('storefront.product.backToHome')}</span>
        </Button>
      </div>
    );
  }

  return (
    <CatalogListingLayout
      title={categoryName}
      breadcrumb={
        <Breadcrumbs
          items={[
            { label: t('storefront.catalog.home'), href: storePath.home() },
            { label: categoryName },
          ]}
        />
      }
      loadingLabel={t('storefront.catalog.loadingCategory')}
      errorTitle={t('storefront.category.loadError')}
      products={listing.products}
      facets={listing.facets}
      isLoading={listing.isLoading}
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
        hasFilters ? (
          <ResultStates
            type="no-results"
            title={t('storefront.category.noResultsTitle')}
            description={t('storefront.category.noResultsHint')}
            actionLabel={t('storefront.category.clearFilters')}
            onRetry={clearFilters}
          />
        ) : (
          <ResultStates
            type="no-results"
            title={t('storefront.category.noProducts')}
            description={t('storefront.category.emptyDesc')}
            actionLabel={t('storefront.catalog.goHome')}
            onRetry={() => goBack(storePath.home())}
          />
        )
      }
    />
  );
};
