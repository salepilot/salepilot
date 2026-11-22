import React, { useEffect } from 'react';
import { storePath, usePageTitle } from '@/shared/navigation';
import { useNavigate } from 'react-router-dom';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { useTranslation } from '@/shared/i18n';
import { SECTION_TYPES, TemplateRenderer } from '@/shared/storefront-theme';
import { SearchBox } from '@/shared/ui/commerce/molecules/SearchBox';
import { SearchEmptyState } from '@/shared/ui/commerce/molecules/SearchEmptyState';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { CatalogListingLayout } from '@/shared/ui/commerce/templates/CatalogListingLayout';
import { useCatalogListing } from '../hooks/useCatalogListing';
import { useListingSearchParams } from '../hooks/useListingSearchParams';
import { useStorefrontRenderContext } from '../hooks/useStorefrontRenderContext';
import { useStorePageTemplate } from '../hooks/useStorePageTemplate';

export const SearchPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { q, sort, filters, setSort, toggleFilter, clearFilters } = useListingSearchParams();
  const template = useStorePageTemplate('search');
  const renderBase = useStorefrontRenderContext();
  const listing = useCatalogListing({ q, sort, filters }, { search_term: q });
  const hasQuery = q.trim().length > 0;
  const title = hasQuery ? t('storefront.search.title', { q }) : t('storefront.search.allTitle');

  usePageTitle(hasQuery ? t('storefront.catalog.searchPageTitle', { q }) : t('storefront.search.allTitle'));
  useEffect(() => {
    if (hasQuery) analytics.track(STORE_EVENTS.search, { search_term: q });
  }, [hasQuery, q]);

  const handleSearch = (term: string) => {
    const next = term.trim();
    if (next) navigate(storePath.search(next));
  };

  const searchContent = (
    <div className="flex flex-col gap-6">
      {/* Desde `md` la única caja es la de la cabecera (refleja `q`); en móvil la página conserva la suya. */}
      <div className="md:hidden">
        <SearchBox key={q} initialValue={q} onSearch={handleSearch} placeholder={t('storefront.header.searchPlaceholder')} />
      </div>
      <CatalogListingLayout
        title={title}
        loadingLabel={t('storefront.catalog.loadingSearch')}
        errorTitle={t('storefront.search.loadError')}
        products={listing.products}
        facets={listing.facets}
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
          hasQuery ? (
            <SearchEmptyState
              query={q}
              didYouMean={listing.didYouMean}
              onClearFilters={clearFilters}
              onGoHome={() => navigate(storePath.home())}
            />
          ) : (
            <ResultStates
              type="no-results"
              title={t('storefront.search.emptyAllTitle')}
              description={t('storefront.home.noProductsDesc')}
              actionLabel={t('storefront.catalog.goHome')}
              onRetry={() => navigate(storePath.home())}
            />
          )
        }
      />
    </div>
  );

  if (!template) return searchContent;

  return (
    <div className="space-y-10">
      <TemplateRenderer
        document={template}
        data={{ products: [], categories: renderBase.categories }}
        context={{ ...renderBase.context, listingPage: { content: searchContent } }}
        primarySectionType={SECTION_TYPES.searchResults}
        fallbackHeading={title}
      />
    </div>
  );
};
