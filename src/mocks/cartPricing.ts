import type { components } from '@/shared/api';
import { roundMoney } from '@/shared/commerce/money';
import { checkCoupon } from './couponRules';

type Cart = components['schemas']['Cart'];
export type CartCouponNotice = NonNullable<Cart['couponNotice']>;

/** IVA que el mock incluye en el precio de lista (19 %). */
export const IVA_RATE = 1.19;

/** Subtotal con impuestos, antes de cualquier cupón: base del mínimo del cupón, del envío gratis y del pedido mínimo. */
export const grossOf = (cart: Cart): number => roundMoney(cart.lines.reduce((acc, line) => acc + line.totalPriceCop, 0));

export interface PricedCart {
  /** Carrito tal como se guarda: sin aviso (el aviso se entrega una sola vez). */
  cart: Cart;
  /** Por qué el servidor quitó el cupón en este recálculo, o null. */
  notice: CartCouponNotice | null;
}

/**
 * Recalcula `subtotalCop`, `taxAmountCop`, `discountCop` y `totalCop` y vuelve a validar el cupón contra el subtotal
 * con impuestos vigente. Si el cupón ya no sirve, lo quita y lo avisa. Cada línea de dinero se redondea una sola vez.
 */
export const priceCart = (cart: Cart): PricedCart => {
  const gross = grossOf(cart);
  const taxAmountCop = roundMoney(gross - gross / IVA_RATE);
  const subtotalCop = roundMoney(gross - taxAmountCop);
  const base = { ...cart, subtotalCop, taxAmountCop, couponNotice: null };

  if (!cart.couponCode) return { cart: { ...base, discountCop: 0, couponCode: null, totalCop: gross }, notice: null };

  const result = checkCoupon(cart.couponCode, gross);
  if (result.ok) {
    return {
      cart: { ...base, couponCode: result.coupon.code, discountCop: result.discountCop, totalCop: roundMoney(gross - result.discountCop) },
      notice: null,
    };
  }
  // Un carrito vacío suelta el cupón sin avisar: no hay nada que explicar.
  const notice: CartCouponNotice | null = gross === 0 ? null : result.reason === 'minimum' ? 'minimum_not_met' : 'no_longer_valid';
  return { cart: { ...base, discountCop: 0, couponCode: null, totalCop: gross }, notice };
};

/** Carrito para la respuesta: lo guardado más el aviso de esta vez. */
export const withNotice = ({ cart, notice }: PricedCart): Cart => ({ ...cart, couponNotice: notice });
