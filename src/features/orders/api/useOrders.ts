import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { orderKeys, type OrderListFilters } from './queryKeys';
import { mapOrderDtoToViewModel, type OrderViewModel } from './mappers';
import { EMPTY_ORDER_ERROR } from './orders.constants';

export interface OrdersPage {
  items: OrderViewModel[];
  nextCursor?: string | null | undefined;
}

export const useOrdersList = (filters: OrderListFilters = {}) => {
  return useInfiniteQuery<OrdersPage, Error>({
    queryKey: orderKeys.list(filters),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const { data } = await apiClient.GET('/orders', {
        params: {
          query: {
            ...(filters.orderStatus ? { status: filters.orderStatus } : {}),
            ...(filters.paymentStatus ? { paymentStatus: filters.paymentStatus } : {}),
            ...(filters.contactId ? { contactId: filters.contactId } : {}),
            ...(filters.q ? { q: filters.q } : {}),
            ...(typeof pageParam === 'string' ? { cursor: pageParam } : {}),
            limit: 20,
          },
        },
      });
      if (!data) throw new Error(EMPTY_ORDER_ERROR);

      return {
        items: data.items.map(mapOrderDtoToViewModel),
        nextCursor: data.nextCursor ?? null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
    staleTime: 60_000,
  });
};

export const useOrder = (id: string | undefined) => {
  return useQuery<OrderViewModel | null, Error>({
    queryKey: orderKeys.detail(id ?? ''),
    queryFn: async () => {
      if (!id) return null;
      const { data } = await apiClient.GET('/orders/{id}', { params: { path: { id } } });
      if (!data) throw new Error(EMPTY_ORDER_ERROR);
      return mapOrderDtoToViewModel(data);
    },
    enabled: Boolean(id),
    staleTime: 60_000,
  });
};
