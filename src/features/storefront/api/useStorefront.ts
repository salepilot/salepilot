import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { storefrontKeys } from './queryKeys';
import { mapProductDtoToViewModel } from './mappers';

export const useStoreConfig = () => {
  return useQuery({
    queryKey: storefrontKeys.config(),
    queryFn: async () => {
      const response = await (apiClient as any).GET('/store/config');
      if (response.error || !response.data) throw new Error('Error al cargar configuración de tienda');
      return response.data;
    },
    staleTime: 60_000,
  });
};

export const useStoreProducts = () => {
  return useQuery({
    queryKey: storefrontKeys.products(),
    queryFn: async () => {
      const response = await (apiClient as any).GET('/store/products');
      if (response.error || !response.data) throw new Error('Error al cargar productos');
      return {
        items: response.data.items.map(mapProductDtoToViewModel),
        nextCursor: response.data.nextCursor,
      };
    },
    staleTime: 30_000,
  });
};

export const useStoreProduct = (id: string) => {
  return useQuery({
    queryKey: storefrontKeys.productDetail(id),
    queryFn: async () => {
      const response = await (apiClient as any).GET('/store/products/{id}', {
        params: { path: { id } },
      });
      if (response.error || !response.data) throw new Error('Error al cargar detalle del producto');
      return mapProductDtoToViewModel(response.data);
    },
    enabled: Boolean(id),
    staleTime: 30_000,
  });
};

export const useAddToCart = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ cartId, productId, quantity }: { cartId?: string; productId: string; quantity: number }) => {
      const response = await (apiClient as any).POST('/store/cart/items', {
        body: { cartId, productId, quantity },
      });
      if (response.error || !response.data) throw new Error('Error al añadir al carrito');
      return response.data;
    },
    onSuccess: (_, variables) => {
      if (variables.cartId) {
        queryClient.invalidateQueries({ queryKey: storefrontKeys.cart(variables.cartId) });
      }
    },
  });
};

export const useCheckout = () => {
  return useMutation({
    mutationFn: async ({ payload, idempotencyKey }: { payload: any; idempotencyKey: string }) => {
      const response = await (apiClient as any).POST('/store/checkout', {
        headers: { 'Idempotency-Key': idempotencyKey },
        body: payload,
      });
      if (response.error || !response.data) throw new Error('Error al procesar el checkout');
      return response.data;
    },
  });
};
