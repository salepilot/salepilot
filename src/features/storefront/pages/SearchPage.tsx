import React, { useEffect } from 'react';
import { storePath } from '@/shared/navigation';
import { useNavigate } from 'react-router-dom';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { useTranslation } from '@/shared/i18n';
import { SearchEmptyState } from '@/shared/ui/commerce/molecules/SearchEmptyState';
import { CatalogListingLayout } from '@/shared/ui/commerce/templates/CatalogListingLayout';
import { useCatalogListing } from '../hooks/useCatalogListing';
import { useListingSearchParams } from '../hooks/useListingSearchParams';

export const SearchPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { q, sort, filters, setSort, toggleFilter, clearFilters } = useListingSearchParams();
  const listing = useCatalogListing({ q, sort, filters }, { search_term: q });
  const title = t('storefront.search.title', { q });

  useEffect(() => {
    document.title = t('storefront.catalog.searchPageTitle', { q });
    if (q) analytics.track(STORE_EVENTS.search, { search_term: q });
  }, [q, t]);

  return (
    <CatalogListingLayout
      title={title}
      loadingLabel={t('storefront.catalog.loadingSearch')}
      errorTitle={t('storefront.search.loadError')}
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
        <SearchEmptyState
          query={q}
          didYouMean={listing.didYouMean}
          onClearFilters={clearFilters}
          onGoHome={() => navigate(storePath.home())}
        />
      }
    />
  );
};
