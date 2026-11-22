import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import { db } from './db';
import { checkCoupon } from './couponRules';
import { grossOf, priceCart, withNotice } from './cartPricing';
import { MOCK_COUPON_MAX_FAILED_ATTEMPTS, MOCK_COUPON_RETRY_AFTER_SECONDS } from './fixtures/coupons';

const CODE_PATTERN = /^[A-Za-z0-9_-]+$/;
const applySchema = z.object({ code: z.string().min(3).max(24) });

const apiError = (status: number, code: string, message: string, details?: Record<string, unknown>, headers?: Record<string, string>) =>
  HttpResponse.json(
    { code, message, ...(details ? { details } : {}), requestId: `req_${status}_${code}` },
    { status, ...(headers ? { headers } : {}) },
  );

/**
 * Cupón del carrito (contrato 0.5.1). El estado vive en el carrito del mock: el borrador de checkout lo hereda.
 * Los intentos fallidos se cuentan por carrito y no se reinician al recargar.
 */
export const cartCouponHandlers = [
  // PUT /store/carts/{id}/coupon
  http.put('/api/v1/store/carts/:id/coupon', async ({ params, request }) => {
    const cartId = String(params.id);
    const cart = db.carts.get(cartId);
    if (!cart) return apiError(404, 'not_found', 'Carrito no encontrado');
    const parsed = applySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return apiError(422, 'validation_error', 'Escribe el código del cupón');

    const attempts = db.couponFailedAttempts.get(cartId) ?? 0;
    if (attempts >= MOCK_COUPON_MAX_FAILED_ATTEMPTS) {
      return apiError(429, 'rate_limited', 'Demasiados intentos', undefined, { 'Retry-After': String(MOCK_COUPON_RETRY_AFTER_SECONDS) });
    }
    const failInvalid = () => {
      db.couponFailedAttempts.set(cartId, attempts + 1);
      return apiError(422, 'coupon_invalid', 'El código no es válido');
    };
    if (cart.lines.length === 0 || !CODE_PATTERN.test(parsed.data.code.trim())) return failInvalid();

    const gross = grossOf(cart);
    const result = checkCoupon(parsed.data.code, gross);
    if (!result.ok && result.reason === 'invalid') return failInvalid();
    if (!result.ok) {
      return apiError(422, 'coupon_minimum_not_met', 'El pedido no alcanza el mínimo del cupón', {
        minSubtotalCop: result.minSubtotalCop,
        subtotalCop: result.subtotalCop,
      });
    }
    db.couponFailedAttempts.delete(cartId);
    const { cart: priced } = priceCart({ ...cart, couponCode: result.coupon.code });
    db.carts.set(cartId, priced);
    return HttpResponse.json(priced);
  }),

  // DELETE /store/carts/{id}/coupon (idempotente)
  http.delete('/api/v1/store/carts/:id/coupon', ({ params }) => {
    const cart = db.carts.get(String(params.id));
    if (!cart) return apiError(404, 'not_found', 'Carrito no encontrado');
    const priced = priceCart({ ...cart, couponCode: null });
    db.carts.set(cart.id, priced.cart);
    return HttpResponse.json(withNotice(priced));
  }),
];
