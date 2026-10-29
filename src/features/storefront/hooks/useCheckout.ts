import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/api';

export const useCheckout = (checkoutId: string) => {
  const queryClient = useQueryClient();

  const { data: deliveryOptions } = useQuery({
    queryKey: ['checkout', checkoutId, 'delivery'],
    queryFn: async () => {
      const { data } = await api.GET('/store/checkouts/{id}/delivery-options', { params: { path: { id: checkoutId } } });
      return data;
    },
    enabled: !!checkoutId,
  });

  const { data: paymentMethods } = useQuery({
    queryKey: ['checkout', checkoutId, 'payment'],
    queryFn: async () => {
      const { data } = await api.GET('/store/checkouts/{id}/payment-methods', { params: { path: { id: checkoutId } } });
      return data;
    },
    enabled: !!checkoutId,
  });

  const updateCheckout = useMutation({
    mutationFn: async (data: any) => {
      const { data: result } = await api.PATCH('/store/checkouts/{id}', { params: { path: { id: checkoutId } }, body: data });
      return result;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['checkout', checkoutId] }),
  });

  const completeCheckout = useMutation({
    mutationFn: async ({ idempotencyKey }: { idempotencyKey: string }) => {
      const { data } = await api.POST('/store/checkouts/{id}/complete', { 
        params: { 
          path: { id: checkoutId },
          header: { 'Idempotency-Key': idempotencyKey }
        }, 
      });
      return data;
    },
  });

  return { deliveryOptions, paymentMethods, updateCheckout, completeCheckout };
};
