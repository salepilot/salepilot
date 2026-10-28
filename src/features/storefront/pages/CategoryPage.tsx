import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCategories } from '@/shared/commerce';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { useTranslation } from '@/shared/i18n';
import { useCatalogListing } from '../hooks/useCatalogListing';
import { useListingSearchParams } from '../hooks/useListingSearchParams';
import { CatalogListingView } from '../components/CatalogListingView';

export const CategoryPage: React.FC = () => {
  const { t } = useTranslation();
  const { slug = '' } = useParams<{ slug: string }>();
  const { data: categories = [] } = useCategories();
  const { sort, filters, setSort, toggleFilter, clearFilters } = useListingSearchParams();

  const categoryName = categories.find((category) => category.slug === slug)?.name ?? (slug || t('storefront.catalog.categoryFallback'));
  const listing = useCatalogListing({ category: slug, sort, filters }, { category: slug });

  useEffect(() => {
    document.title = t('storefront.catalog.pageTitle', { name: categoryName });
  }, [categoryName, t]);

  return (
    <CatalogListingView
      title={categoryName}
      breadcrumb={
        <nav className="text-sm text-[var(--color-text-muted)]" aria-label={t('storefront.catalog.breadcrumbLabel')}>
          <ol className="flex items-center gap-2">
            <li>
              <Link to="/" className="hover:underline">
                {t('storefront.catalog.home')}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="text-[var(--color-text)] font-medium" aria-current="page">
              {categoryName}
            </li>
          </ol>
        </nav>
      }
      loadingLabel={t('storefront.catalog.loadingCategory')}
      errorTitle={t('storefront.category.loadError')}
      listing={listing}
      sort={sort}
      onSortChange={setSort}
      activeFilters={filters}
      onFilterChange={toggleFilter}
      onClearFilters={clearFilters}
      emptyState={
        <ResultStates
          type="no-results"
          title={t('storefront.category.noResultsTitle')}
          description={t('storefront.category.noResultsHint')}
          actionLabel={t('storefront.category.clearFilters')}
          onRetry={clearFilters}
        />
      }
    />
  );
};
