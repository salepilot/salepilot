import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useCategories } from '@/shared/commerce';
import { apiClient } from '@/shared/api';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { FiltersPanel } from '@/shared/ui/commerce/organisms/FiltersPanel';
import { SortSelect } from '@/shared/ui/commerce/organisms/SortSelect';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { Skeleton } from '@/shared/ui';
import { analytics } from '@/shared/analytics';
import { mapProductSummary } from '@/shared/commerce/mappers';

export const CategoryPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: rawCategories } = useCategories();
  const categories = Array.isArray(rawCategories) ? rawCategories : (rawCategories as any)?.items || [];
  const h1Ref = useRef<HTMLHeadingElement>(null);

  const sort = searchParams.get('sort') || 'popular';
  
  // Active filters from searchParams
  const activeFilters: Record<string, string[]> = {};
  searchParams.forEach((val, key) => {
    if (key !== 'sort' && key !== 'cursor' && key !== 'q') {
      if (!activeFilters[key]) activeFilters[key] = [];
      activeFilters[key].push(val);
    }
  });

  const [products, setProducts] = useState<any[]>([]);
  const [facets, setFacets] = useState<any[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  const categoryObj = categories.find((c: any) => c.slug === slug);
  const categoryName = categoryObj?.name || slug || 'Categoría';

  useEffect(() => {
    document.title = `${categoryName} - Tienda`;
    h1Ref.current?.focus();
  }, [categoryName]);

  useEffect(() => {
    let isMounted = true;
    const fetchCatalog = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const queryParams: Record<string, any> = {
          category: slug,
          sort,
        };
        searchParams.forEach((val, key) => {
          if (key !== 'sort' && key !== 'cursor') {
            queryParams[key] = val;
          }
        });

        const { data, error: apiError } = await apiClient.GET('/store/products', {
          params: { query: queryParams },
        });

        if (apiError) throw new Error('Error al cargar productos');
        if (isMounted && data) {
          const mapped = data.items.map(mapProductSummary);
          setProducts(mapped);
          setFacets(data.facets || []);
          setNextCursor(data.nextCursor || null);
          analytics.track('view_item_list', { category: slug, count: mapped.length });
        }
      } catch (err: any) {
        if (isMounted) setError(err.message || 'Error desconocido');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchCatalog();
    return () => {
      isMounted = false;
    };
  }, [slug, searchParams, sort]);

  const handleLoadMore = async () => {
    if (!nextCursor || isFetchingMore) return;
    setIsFetchingMore(true);
    try {
      const queryParams: Record<string, any> = {
        category: slug,
        sort,
        cursor: nextCursor,
      };
      searchParams.forEach((val, key) => {
        if (key !== 'sort' && key !== 'cursor') {
          queryParams[key] = val;
        }
      });

      const { data } = await apiClient.GET('/store/products', {
        params: { query: queryParams },
      });

      if (data) {
        const mapped = data.items.map(mapProductSummary);
        setProducts((prev) => [...prev, ...mapped]);
        setNextCursor(data.nextCursor || null);
      }
    } finally {
      setIsFetchingMore(false);
    }
  };

  const handleFilterChange = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams);
    const existing = newParams.getAll(key);
    if (existing.includes(value)) {
      newParams.delete(key);
      existing.filter((v) => v !== value).forEach((v) => newParams.append(key, v));
    } else {
      newParams.append(key, value);
    }
    newParams.delete('cursor');
    setSearchParams(newParams);
    analytics.track('filter_applied', { filter_key: key, filter_value: value });
  };

  const handleClearFilters = () => {
    const newParams = new URLSearchParams();
    if (sort) newParams.set('sort', sort);
    setSearchParams(newParams);
  };

  const handleSortChange = (newSort: string) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set('sort', newSort);
    newParams.delete('cursor');
    setSearchParams(newParams);
  };

  if (isLoading && products.length === 0) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Cargando categoría">
        <Skeleton className="h-8 w-64 rounded-xl" />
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
    return (
      <ResultStates
        type="error"
        title="Error al cargar la categoría"
        description={error}
        onRetry={() => window.location.reload()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Breadcrumbs & Title */}
      <div className="flex flex-col gap-2 border-b pb-6">
        <nav className="text-sm text-gray-500" aria-label="Migas de pan">
          <ol className="flex items-center gap-2">
            <li><a href="/" className="hover:underline">Inicio</a></li>
            <li>/</li>
            <li className="text-gray-900 font-medium" aria-current="page">{categoryName}</li>
          </ol>
        </nav>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h1 ref={h1Ref} tabIndex={-1} className="text-3xl font-extrabold text-gray-900 outline-none">
            {categoryName}
          </h1>
          <div className="flex items-center gap-4 justify-between md:justify-end">
            <button
              onClick={() => setIsMobileFiltersOpen(true)}
              className="md:hidden border px-4 py-2 rounded-xl text-sm font-medium bg-gray-50"
            >
              Filtros
            </button>
            <SortSelect value={sort} onChange={handleSortChange} />
          </div>
        </div>
        <p className="text-sm text-gray-500" aria-live="polite">
          {products.length} productos encontrados
        </p>
      </div>

      {/* Catalog Layout */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        <FiltersPanel
          facets={facets}
          activeFilters={activeFilters}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          isOpen={isMobileFiltersOpen}
          onClose={() => setIsMobileFiltersOpen(false)}
          resultsCount={products.length}
        />

        <div className="md:col-span-3 flex flex-col gap-8">
          {products.length === 0 ? (
            <ResultStates
              type="no-results"
              title="No se encontraron productos"
              description="Prueba cambiando los filtros seleccionados o limpiando la búsqueda."
              actionLabel="Limpiar filtros"
              onRetry={handleClearFilters}
            />
          ) : (
            <>
              <ProductGrid products={products} />
              {nextCursor && (
                <div className="flex justify-center mt-8">
                  <button
                    onClick={handleLoadMore}
                    disabled={isFetchingMore}
                    className="border border-blue-600 text-blue-600 font-bold px-8 py-3 rounded-xl hover:bg-blue-50 transition-colors disabled:opacity-50"
                  >
                    {isFetchingMore ? 'Cargando...' : 'Cargar más productos'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
