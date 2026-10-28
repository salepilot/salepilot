import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { orderKeys } from './queryKeys';
import { mapOrderDtoToViewModel, type OrderViewModel } from './mappers';
import { EMPTY_ORDER_ERROR, type OrderStatus } from './orders.constants';

export interface UpdateOrderStatusInput {
  id: string;
  /** Estado nuevo. */
  orderStatus: OrderStatus;
  /** Estado que la persona vio al abrir el pedido (el servidor detecta si otra persona lo cambió). */
  fromStatus: OrderStatus;
}

/** Cambia el estado del pedido en el servidor (PATCH /orders/{id}/status). */
export const useUpdateOrderStatus = () => {
  const queryClient = useQueryClient();

  return useMutation<OrderViewModel, Error, UpdateOrderStatusInput>({
    mutationFn: async ({ id, orderStatus, fromStatus }) => {
      const { data } = await apiClient.PATCH('/orders/{id}/status', {
        params: { path: { id } },
        body: { orderStatus, fromStatus },
      });
      if (!data) throw new Error(EMPTY_ORDER_ERROR);
      return mapOrderDtoToViewModel(data);
    },
    onSuccess: (order) => {
      queryClient.setQueryData(orderKeys.detail(order.id), order);
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(variables.id) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
};
