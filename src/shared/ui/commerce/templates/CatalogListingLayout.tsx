import { Icon } from '../../atoms/Icon';
import React, { useEffect, useRef, useState } from 'react';
import { DESKTOP_FILTERS_MEDIA_QUERY, RESPONSIVE_GRID } from '../../responsive.constants';
import { Button } from '../../atoms/Button';
import { Skeleton } from '../../atoms/Skeleton';
import { FiltersPanel, type FilterFacet } from '../organisms/FiltersPanel';
import { ProductGrid } from '../organisms/ProductGrid';
import { ResultStates } from '../organisms/ResultStates';
import { SortSelect } from '../organisms/SortSelect';
import { useTranslation } from '@/shared/i18n';
import { useGridDensity } from '@/shared/hooks';
import { ViewModeToggle } from '../../molecules/ViewModeToggle';
import type { ProductSummary } from '../../../commerce/types';

const STOREFRONT_GRID_MAX_COLUMNS = 4;

export interface CatalogListingLayoutProps {
  title: string;
  breadcrumb?: React.ReactNode;
  loadingLabel: string;
  errorTitle: string;
  products: ProductSummary[];
  facets: FilterFacet[];
  isLoading: boolean;
  /** Recarga con datos visibles (filtro u orden): la rejilla se atenúa con aria-busy, sin esqueleto. */
  isRefreshing?: boolean;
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
  /** Nivel del título; `h2` solo cuando el listado se muestra dentro de otra página (catálogo). */
  headingLevel?: 'h1' | 'h2';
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
  isRefreshing = false,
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
  headingLevel = 'h1',
}) => {
  const { t } = useTranslation();
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const Heading = headingLevel;
  /** Con filtros laterales la rejilla ocupa 3/4 del ancho: tope de 4 columnas. */
  const density = useGridDensity('storefront', STOREFRONT_GRID_MAX_COLUMNS);

  // El foco va al título solo cuando cambia (no en cada recarga por filtro u orden).
  const focusedTitleRef = useRef<string | null>(null);
  useEffect(() => {
    if (!focusHeading || isLoading || focusedTitleRef.current === title) return;
    focusedTitleRef.current = title;
    h1Ref.current?.focus({ preventScroll: true });
  }, [title, isLoading, focusHeading]);

  // Al pasar al layout de escritorio, el panel lateral reemplaza la hoja de filtros:
  // se cierra para que no quede un diálogo abierto e invisible tras redimensionar.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia(DESKTOP_FILTERS_MEDIA_QUERY);
    const closeFiltersOnDesktop = () => {
      if (mediaQuery.matches) setIsMobileFiltersOpen(false);
    };
    closeFiltersOnDesktop();
    mediaQuery.addEventListener('change', closeFiltersOnDesktop);
    return () => mediaQuery.removeEventListener('change', closeFiltersOnDesktop);
  }, []);

  if (isLoading) {
    return (
      <div role="status" className="space-y-6" aria-busy="true">
        <span className="sr-only">{loadingLabel}</span>
        <Skeleton className="h-8 w-64 max-w-full rounded-xl" />
        <div className={RESPONSIVE_GRID.sidebar}>
          <Skeleton className="hidden h-96 w-full rounded-xl lg:block" />
          <div className={`${RESPONSIVE_GRID.storeCatalog} lg:col-span-3`}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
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
      ? t('storefront.catalog.showingOne')
      : t('storefront.catalog.showingMany', { count: products.length });

  return (
    <div className="flex flex-col gap-8 xl:gap-10">
      <div className="flex flex-col gap-2 pb-6">
        {breadcrumb}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <Heading
            ref={h1Ref}
            tabIndex={-1}
            className="text-2xl font-extrabold text-[var(--color-text)] outline-none sm:text-3xl xl:text-4xl"
          >
            {title}
          </Heading>
          <div className="flex items-center justify-between gap-4 md:justify-end">
            <Button variant="outline" className="lg:hidden" onClick={() => setIsMobileFiltersOpen(true)}><Icon name="SlidersHorizontal" size="sm" />
              {t('storefront.catalog.filtersButton')}
            </Button>
            <SortSelect value={sort} onChange={onSortChange} />
            <ViewModeToggle density={density} />
          </div>
        </div>
        {/* Contador propio del listado de tienda (patrón T2): honesto y anunciado; no usa ListToolbar del panel (R10-TI-16). */}
        <p className="text-sm text-[var(--color-text-muted)]" aria-live="polite">
          {foundLabel}
        </p>
      </div>

      <div className={`${RESPONSIVE_GRID.sidebar} xl:gap-10`}>
        <FiltersPanel
          facets={facets}
          activeFilters={activeFilters}
          onFilterChange={onFilterChange}
          onClearFilters={onClearFilters}
          isOpen={isMobileFiltersOpen}
          onClose={() => setIsMobileFiltersOpen(false)}
          resultsCount={products.length}
        />

        <div
          aria-busy={isRefreshing}
          className={`flex flex-col gap-8 transition-opacity lg:col-span-3 ${isRefreshing ? 'opacity-60' : ''}`}
        >
          {products.length === 0 ? (
            emptyState
          ) : (
            <>
              <ProductGrid products={products} gridClassName={density.gridClass(RESPONSIVE_GRID.storeCatalog)} />
              {hasNextPage && (
                <div className="flex justify-center mt-8">
                  <Button variant="outline" onClick={onLoadMore} isLoading={isFetchingNextPage}><Icon name="ChevronDown" size="sm" />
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
