import { useInfiniteQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { commerceKeys } from '@/shared/commerce/queryKeys';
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
  const query = useInfiniteQuery({
    queryKey: commerceKeys.listing(params),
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
      if (!pageParam) {
        analytics.track(STORE_EVENTS.viewItemList, { ...analyticsProps, count: data.items.length });
      }
      return data;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const pages = query.data?.pages ?? [];

  return {
    products: pages.flatMap((page) => page.items.map(mapProductSummary)),
    facets: pages[0]?.facets ?? [],
    /** Corrección sugerida por el servidor cuando la búsqueda no tuvo resultados. */
    didYouMean: pages[0]?.didYouMean ?? null,
    hasNextPage: query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    isLoading: query.isLoading,
    isFetchingNextPage: query.isFetchingNextPage,
    error: query.error,
    refetch: query.refetch,
  };
};
