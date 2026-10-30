import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../../atoms/Button';
import { Skeleton } from '../../atoms/Skeleton';
import { FiltersPanel, type FilterFacet } from '../organisms/FiltersPanel';
import { ProductGrid } from '../organisms/ProductGrid';
import { ResultStates } from '../organisms/ResultStates';
import { SortSelect } from '../organisms/SortSelect';
import { SlidersHorizontal } from 'lucide-react';
import { Icon } from '../../atoms/Icon';
import { useTranslation } from '@/shared/i18n';
import type { ProductSummary } from '../../../commerce/types';

export interface CatalogListingLayoutProps {
  title: string;
  breadcrumb?: React.ReactNode;
  loadingLabel: string;
  errorTitle: string;
  products: ProductSummary[];
  facets: FilterFacet[];
  isLoading: boolean;
  error: unknown;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
  sort: string;
  onSortChange: (value: string) => void;
  activeFilters: Record<string, string[]>;
  onFilterChange: (key: string, value: string) => void;
  onClearFilters: () => void;
  /** Contenido cuando no hay productos. */
  emptyState: React.ReactNode;
  /** En la tienda mueve el foco al `h1`; en el catálogo del DS se desactiva. */
  focusHeading?: boolean;
}

/**
 * Plantilla de listado del catálogo compartida por categoría y búsqueda:
 * carga, error, filtros, orden, resultados y paginación.
 */
export const CatalogListingLayout: React.FC<CatalogListingLayoutProps> = ({
  title,
  breadcrumb,
  loadingLabel,
  errorTitle,
  products,
  facets,
  isLoading,
  error,
  hasNextPage,
  isFetchingNextPage,
  onRetry,
  onLoadMore,
  sort,
  onSortChange,
  activeFilters,
  onFilterChange,
  onClearFilters,
  emptyState,
  focusHeading = true,
}) => {
  const { t } = useTranslation();
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusHeading && !isLoading) h1Ref.current?.focus();
  }, [title, isLoading, focusHeading]);

  if (isLoading) {
    return (
      <div role="status" className="space-y-6" aria-busy="true">
        <span className="sr-only">{loadingLabel}</span>
        <Skeleton className="h-8 w-64 max-w-full rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Skeleton className="hidden md:block h-96 w-full rounded-xl" />
          <div className="md:col-span-3 grid grid-cols-2 md:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-72 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return <ResultStates type="error" title={errorTitle} error={error} onRetry={onRetry} />;
  }

  const foundLabel =
    products.length === 1
      ? t('storefront.catalog.foundOne')
      : t('storefront.catalog.foundMany', { count: products.length });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2 border-b border-[var(--color-border)] pb-6">
        {breadcrumb}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h1 ref={h1Ref} tabIndex={-1} className="text-3xl font-extrabold text-[var(--color-text)] outline-none">
            {title}
          </h1>
          <div className="flex items-center gap-4 justify-between md:justify-end">
            <Button variant="outline" className="md:hidden flex items-center gap-2" onClick={() => setIsMobileFiltersOpen(true)}>
              <Icon icon={SlidersHorizontal} size="xs" aria-hidden="true" />
              <span>{t('storefront.catalog.filtersButton')}</span>
            </Button>
            <SortSelect value={sort} onChange={onSortChange} />
          </div>
        </div>
        <p className="text-sm text-[var(--color-text-muted)]" aria-live="polite">
          {foundLabel}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        <FiltersPanel
          facets={facets}
          activeFilters={activeFilters}
          onFilterChange={onFilterChange}
          onClearFilters={onClearFilters}
          isOpen={isMobileFiltersOpen}
          onClose={() => setIsMobileFiltersOpen(false)}
          resultsCount={products.length}
        />

        <div className="md:col-span-3 flex flex-col gap-8">
          {products.length === 0 ? (
            emptyState
          ) : (
            <>
              <ProductGrid products={products} />
              {hasNextPage && (
                <div className="flex justify-center mt-8">
                  <Button variant="outline" onClick={onLoadMore} isLoading={isFetchingNextPage}>
                    {isFetchingNextPage ? t('storefront.catalog.loadingMore') : t('storefront.catalog.loadMore')}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
