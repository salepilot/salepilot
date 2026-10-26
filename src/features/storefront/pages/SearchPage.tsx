import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { apiClient } from '@/shared/api';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { FiltersPanel } from '@/shared/ui/commerce/organisms/FiltersPanel';
import { SortSelect } from '@/shared/ui/commerce/organisms/SortSelect';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { Skeleton } from '@/shared/ui';
import { analytics } from '@/shared/analytics';
import { mapProductSummary } from '@/shared/commerce/mappers';

export const SearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const sort = searchParams.get('sort') || 'popular';
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const navigate = useNavigate();

  const activeFilters: Record<string, string[]> = {};
  searchParams.forEach((val, key) => {
    if (key !== 'sort' && key !== 'cursor' && key !== 'q') {
      if (!activeFilters[key]) activeFilters[key] = [];
      activeFilters[key].push(val);
    }
  });

  const [products, setProducts] = useState<any[]>([]);
  const [facets, setFacets] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  useEffect(() => {
    document.title = `Búsqueda: "${q}" - Tienda`;
    h1Ref.current?.focus();
    analytics.track('search', { search_term: q });
  }, [q]);

  useEffect(() => {
    let isMounted = true;
    const fetchSearch = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const queryParams: Record<string, any> = {
          q,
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

        if (apiError) throw new Error('Error al realizar la búsqueda');
        if (isMounted && data) {
          const mapped = data.items.map(mapProductSummary);
          setProducts(mapped);
          setFacets(data.facets || []);
          analytics.track('view_item_list', { search_term: q, count: mapped.length });
        }
      } catch (err: any) {
        if (isMounted) setError(err.message || 'Error desconocido');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchSearch();
    return () => {
      isMounted = false;
    };
  }, [q, searchParams]);

  const handleFilterChange = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams);
    const existing = newParams.getAll(key);
    if (existing.includes(value)) {
      newParams.delete(key);
      existing.filter((v) => v !== value).forEach((v) => newParams.append(key, v));
    } else {
      newParams.append(key, value);
    }
    setSearchParams(newParams);
  };

  const handleClearFilters = () => {
    const newParams = new URLSearchParams();
    if (q) newParams.set('q', q);
    if (sort) newParams.set('sort', sort);
    setSearchParams(newParams);
  };

  const handleSortChange = (newSort: string) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set('sort', newSort);
    setSearchParams(newParams);
  };

  if (isLoading && products.length === 0) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Buscando productos">
        <Skeleton className="h-8 w-72 rounded-xl" />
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
        title="Error en la búsqueda"
        description={error}
        onRetry={() => window.location.reload()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Title & Sort */}
      <div className="flex flex-col gap-2 border-b pb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h1 ref={h1Ref} tabIndex={-1} className="text-3xl font-extrabold text-gray-900 outline-none">
            Resultados para &ldquo;{q}&rdquo;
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
          {products.length} resultados encontrados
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
            <div className="flex flex-col items-center justify-center py-16 text-center gap-6 border rounded-3xl bg-gray-50 p-8">
              <span className="text-5xl">🔍</span>
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-gray-900">No encontramos resultados para &ldquo;{q}&rdquo;</h2>
                <p className="text-sm text-gray-600 max-w-md mx-auto">
                  Verifica tu ortografía, intenta con términos más generales o limpia los filtros activos.
                </p>
              </div>
              <div className="flex flex-wrap gap-4 justify-center">
                <button
                  onClick={handleClearFilters}
                  className="bg-blue-600 text-white font-bold px-6 py-3 rounded-xl shadow hover:bg-blue-700 transition-colors"
                >
                  Limpiar filtros y búsqueda
                </button>
                <button
                  onClick={() => navigate('/')}
                  className="border border-gray-300 font-bold px-6 py-3 rounded-xl hover:bg-gray-100 transition-colors"
                >
                  Ver inicio
                </button>
              </div>
            </div>
          ) : (
            <ProductGrid products={products} />
          )}
        </div>
      </div>
    </div>
  );
};
