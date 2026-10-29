import React, { useEffect } from 'react';
import { storePath } from '@/shared/navigation';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Button } from '@/shared/ui';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { useTranslation } from '@/shared/i18n';
import { useCatalogListing } from '../hooks/useCatalogListing';
import { useListingSearchParams } from '../hooks/useListingSearchParams';
import { CatalogListingView } from '../components/CatalogListingView';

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
    <CatalogListingView
      title={title}
      loadingLabel={t('storefront.catalog.loadingSearch')}
      errorTitle={t('storefront.search.loadError')}
      listing={listing}
      sort={sort}
      onSortChange={setSort}
      activeFilters={filters}
      onFilterChange={toggleFilter}
      onClearFilters={clearFilters}
      emptyState={
        <div className="flex flex-col items-center justify-center py-16 text-center gap-6 border border-[var(--color-border)] rounded-3xl bg-[var(--color-surface-subtle)] p-8">
          <Search aria-hidden="true" className="w-12 h-12 text-[var(--color-text-muted)]" />
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-[var(--color-text)]">{t('storefront.catalog.searchEmptyTitle', { q })}</h2>
            <p className="text-sm text-[var(--color-text-muted)] max-w-md mx-auto">{t('storefront.catalog.searchEmptyHint')}</p>
            {listing.didYouMean && (
              <p className="text-base">
                <Link
                  to={storePath.search(listing.didYouMean)}
                  className="inline-flex min-h-[44px] items-center font-semibold underline text-[var(--color-primary)]"
                >
                  {t('storefront.search.didYouMean', { term: listing.didYouMean })}
                </Link>
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-4 justify-center">
            <Button variant="primary" onClick={clearFilters}>
              {t('storefront.catalog.clearFilters')}
            </Button>
            <Button variant="outline" onClick={() => navigate(storePath.home())}>
              {t('storefront.catalog.goHome')}
            </Button>
          </div>
        </div>
      }
    />
  );
};
