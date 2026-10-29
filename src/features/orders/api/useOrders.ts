import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { orderKeys, type OrderListFilters } from './queryKeys';
import { mapOrderDtoToViewModel, type OrderViewModel } from './mappers';

export interface OrdersPage {
  items: OrderViewModel[];
  nextCursor?: string | null | undefined;
}

export const useOrdersList = (filters: OrderListFilters = {}) => {
  return useInfiniteQuery<OrdersPage, Error>({
    queryKey: orderKeys.list(filters),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const response = await apiClient.GET('/orders', {
        params: {
          query: {
            status: filters.orderStatus as any,
            paymentStatus: filters.paymentStatus as any,
            cursor: (pageParam as string | null) || undefined,
            limit: 20,
          },
        },
      });

      if (response.error || !response.data) {
        throw new Error('Error al cargar pedidos');
      }

      return {
        items: response.data.items.map(mapOrderDtoToViewModel),
        nextCursor: response.data.nextCursor ?? null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
    staleTime: 60_000,
  });
};

export const useOrder = (id: string | undefined) => {
  return useQuery<OrderViewModel | null, Error>({
    queryKey: orderKeys.detail(id || ''),
    queryFn: async () => {
      if (!id) return null;
      const response = await apiClient.GET('/orders/{id}', {
        params: { path: { id } },
      });

      if (response.error || !response.data) {
        throw new Error('Error al cargar pedido');
      }

      return mapOrderDtoToViewModel(response.data);
    },
    enabled: Boolean(id),
    staleTime: 60_000,
  });
};
