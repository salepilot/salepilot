import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/api';
import { commerceKeys } from '@/shared/commerce/queryKeys';
import { mapCart } from '@/shared/commerce/mappers';
import { cartCouponSchema, type CartCoupon } from '../model/coupon';

const INVALID_RESPONSE = 'coupon_response_invalid';
const NO_CART = 'coupon_no_cart';

/**
 * Puerto de la UI para el cupón del carrito: la pantalla no llama a la API. El servidor recalcula descuento y total y
 * devuelve el carrito; el checkout hereda ese descuento, así que no hay un segundo punto donde aplicarlo.
 */
export const useCartCoupon = (cartId: string | null) => {
  const queryClient = useQueryClient();

  const publish = (data: unknown, cart: Parameters<typeof mapCart>[0] | undefined): CartCoupon => {
    const parsed = cartCouponSchema.safeParse(data);
    if (!parsed.success || !cart) throw new Error(INVALID_RESPONSE);
    queryClient.setQueryData(commerceKeys.cart(parsed.data.id), mapCart(cart));
    void queryClient.invalidateQueries({ queryKey: commerceKeys.cartAll });
    return parsed.data;
  };

  const applyCoupon = useMutation<CartCoupon, Error, string>({
    mutationFn: async (code) => {
      if (!cartId) throw new Error(NO_CART);
      const { data } = await api.PUT('/store/carts/{id}/coupon', { params: { path: { id: cartId } }, body: { code } });
      return publish(data, data);
    },
  });

  const removeCoupon = useMutation<CartCoupon, Error, void>({
    mutationFn: async () => {
      if (!cartId) throw new Error(NO_CART);
      const { data } = await api.DELETE('/store/carts/{id}/coupon', { params: { path: { id: cartId } } });
      return publish(data, data);
    },
  });

  return { applyCoupon, removeCoupon };
};
