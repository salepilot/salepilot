import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { commerceKeys } from '@/shared/commerce/queryKeys';
import { usePreviewMode } from '@/shared/commerce/previewMode';
import { useProducts } from '@/shared/commerce';
import { mapProductSummary } from '@/shared/commerce/mappers';
import { t } from '@/shared/i18n';
import { LISTING_ERROR_KEY } from './store.constants';
import type { SortValue } from './store.constants';

export interface ListingParams {
  category?: string | undefined;
  q?: string | undefined;
  sort: SortValue;
  /** Filtros activos por facet (clave → valores); vienen de la URL. */
  filters: Record<string, string[]>;
}

/**
 * Listado paginado del catálogo (categoría o búsqueda) con facets y cursor.
 * Reemplaza la carga manual con useState que repetían CategoryPage y SearchPage.
 */
export const useCatalogListing = (params: ListingParams, analyticsProps: Record<string, string | number>) => {
  const isPreview = usePreviewMode();
  const previewProducts = useProducts({ sort: 'popular' }, { enabled: isPreview });
  const query = useInfiniteQuery({
    queryKey: commerceKeys.listing(params),
    enabled: !isPreview,
    // Un filtro u orden nuevo conserva el listado anterior mientras llega el nuevo: sin esqueleto ni foco perdido (R10-TI-02).
    placeholderData: keepPreviousData,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const { data } = await apiClient.GET('/store/products', {
        params: {
          query: {
            ...params.filters,
            sort: params.sort,
            ...(params.category ? { category: params.category } : {}),
            ...(params.q ? { q: params.q } : {}),
            ...(pageParam ? { cursor: pageParam } : {}),
          },
        },
      });
      if (!data) throw new Error(t(LISTING_ERROR_KEY));
      if (!isPreview && !pageParam) {
        analytics.track(STORE_EVENTS.viewItemList, { ...analyticsProps, count: data.items.length });
      }
      return data;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const pages = query.data?.pages ?? [];

  return {
    products: isPreview ? previewProducts.data?.items ?? [] : pages.flatMap((page) => page.items.map(mapProductSummary)),
    facets: isPreview ? [] : pages[0]?.facets ?? [],
    /** Corrección sugerida por el servidor cuando la búsqueda no tuvo resultados. */
    didYouMean: isPreview ? null : pages[0]?.didYouMean ?? null,
    hasNextPage: isPreview ? false : query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    isLoading: isPreview ? previewProducts.isLoading : query.isLoading,
    isFetchingNextPage: isPreview ? false : query.isFetchingNextPage,
    /** Recarga con datos visibles (filtro, orden): el listado se atenúa, no se reemplaza. */
    isRefreshing: isPreview ? false : query.isFetching && !query.isFetchingNextPage && !query.isLoading,
    error: isPreview ? previewProducts.error : query.error,
    refetch: isPreview ? previewProducts.refetch : query.refetch,
  };
};
