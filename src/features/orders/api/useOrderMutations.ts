import { useMutation, useQueryClient } from '@tanstack/react-query';
import { orderKeys } from './queryKeys';

export interface UpdateOrderStatusInput {
  id: string;
  orderStatus: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
}

export const useUpdateOrderStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, orderStatus }: UpdateOrderStatusInput) => {
      // Endpoint mutation for order status
      return { id, orderStatus };
    },
    onSettled: (_data, _error, variables) => {
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
};
