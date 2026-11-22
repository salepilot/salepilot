import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '@/mocks/db';
import { MOCK_COUPON_CODES, MOCK_COUPON_MAX_FAILED_ATTEMPTS } from '@/mocks/fixtures/coupons';
import { apiClient, ApiError } from '@/shared/api';
import { roundMoney } from '@/shared/commerce/money';

/** Carrito con el primer producto activo; `priceCop` fija su precio para controlar los importes. */
const seed = async (quantity = 2, priceCop?: number) => {
  if (priceCop !== undefined) {
    const target = db.products.find((product) => product.status === 'active');
    db.products = db.products.map((product) => (product.id === target?.id ? { ...product, priceCop } : product));
  }
  const { data: cart } = await apiClient.POST('/store/carts', {});
  const cartId = cart?.id ?? '';
  const productId = db.products.find((product) => product.status === 'active')?.id ?? '';
  const { data } = await apiClient.POST('/store/carts/{id}/items', {
    params: { path: { id: cartId } },
    body: { productId, variantId: null, quantity },
  });
  return { cartId, itemId: data?.lines[0]?.itemId ?? '', gross: data?.totalCop ?? 0 };
};

const apply = (cartId: string, code: string) => apiClient.PUT('/store/carts/{id}/coupon', { params: { path: { id: cartId } }, body: { code } });

const rejection = async (promise: Promise<unknown>): Promise<ApiError> => {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error;
  }
  throw new Error('expected ApiError');
};

const redemptionsOf = (code: string): number => db.coupons.find((coupon) => coupon.code === code)?.redemptionsCount ?? 0;

const setMinimum = (code: string, minSubtotalCop: number) => {
  db.coupons = db.coupons.map((coupon) => (coupon.code === code ? { ...coupon, minSubtotalCop } : coupon));
};

const checkoutData = {
  contact: { fullName: 'María Torres', email: 'maria@correo.com', phone: '3001234567' },
  shippingAddress: { addressLine: 'Calle 100 # 15-20', city: 'Bogotá D.C.', department: 'Bogotá D.C.' },
  deliveryOptionId: 'del_standard',
  paymentMethodKind: 'cash_on_delivery' as const,
  acceptTerms: true,
  acceptDataProcessing: true,
};

describe('Mock del cupón del carrito', () => {
  beforeEach(() => db.reset());

  it('aplica un cupón válido y recalcula descuento y total del carrito', async () => {
    const { cartId, gross } = await seed();
    const { data } = await apply(cartId, 'bienvenida10');
    const discount = roundMoney(gross * 0.1);
    expect(data?.couponCode).toBe('BIENVENIDA10');
    expect(data?.discountCop).toBe(discount);
    expect(data?.totalCop).toBe(roundMoney(gross - discount));
    expect(data?.couponNotice).toBeNull();
    const { data: reread } = await apiClient.GET('/store/carts/{id}', { params: { path: { id: cartId } } });
    expect([reread?.couponCode, reread?.discountCop, reread?.totalCop]).toEqual(['BIENVENIDA10', discount, roundMoney(gross - discount)]);
  });

  it('responde coupon_invalid para inexistente, pausado, vencido y agotado', async () => {
    for (const code of ['NOEXISTE', MOCK_COUPON_CODES.paused, MOCK_COUPON_CODES.expired, MOCK_COUPON_CODES.exhausted]) {
      const { cartId } = await seed();
      const error = await rejection(apply(cartId, code));
      expect([error.status, error.code]).toEqual([422, 'coupon_invalid']);
    }
  });

  it('responde coupon_minimum_not_met con el mínimo y el subtotal', async () => {
    const { cartId, gross } = await seed(1);
    setMinimum(MOCK_COUPON_CODES.activeFixedWithMinimum, gross + 1000);
    const error = await rejection(apply(cartId, MOCK_COUPON_CODES.activeFixedWithMinimum));
    expect(error.code).toBe('coupon_minimum_not_met');
    expect(error.details).toEqual({ minSubtotalCop: gross + 1000, subtotalCop: gross });
  });

  it('limita los intentos fallidos con 429 y Retry-After', async () => {
    const { cartId } = await seed();
    for (let i = 0; i < MOCK_COUPON_MAX_FAILED_ATTEMPTS; i += 1) await rejection(apply(cartId, 'NOEXISTE'));
    const error = await rejection(apply(cartId, 'NOEXISTE'));
    expect([error.status, error.retryAfterSeconds]).toEqual([429, 30]);
  });

  it('quita el cupón (idempotente) y devuelve el total sin descuento', async () => {
    const { cartId, gross } = await seed();
    await apply(cartId, MOCK_COUPON_CODES.activePercent);
    const removed = await apiClient.DELETE('/store/carts/{id}/coupon', { params: { path: { id: cartId } } });
    expect([removed.data?.couponCode, removed.data?.discountCop, removed.data?.totalCop]).toEqual([null, 0, gross]);
    const again = await apiClient.DELETE('/store/carts/{id}/coupon', { params: { path: { id: cartId } } });
    expect(again.data?.discountCop).toBe(0);
  });

  it('un cambio del carrito recalcula el descuento en cada respuesta (cambiar cantidad)', async () => {
    const { cartId, itemId } = await seed(2);
    await apply(cartId, MOCK_COUPON_CODES.activePercent);
    const { data } = await apiClient.PATCH('/store/carts/{id}/items/{itemId}', { params: { path: { id: cartId, itemId } }, body: { quantity: 3 } });
    const gross = data?.lines[0]?.totalPriceCop ?? 0;
    expect(data?.discountCop).toBe(roundMoney(gross * 0.1));
    expect(data?.totalCop).toBe(roundMoney(gross - roundMoney(gross * 0.1)));
  });

  it('avisa una sola vez cuando un cambio deja el subtotal por debajo del mínimo y quita el cupón', async () => {
    const { cartId, itemId, gross } = await seed(2, 30000);
    setMinimum(MOCK_COUPON_CODES.activeFixedWithMinimum, 50000);
    expect(gross).toBe(60000);
    await apply(cartId, MOCK_COUPON_CODES.activeFixedWithMinimum);
    const { data } = await apiClient.PATCH('/store/carts/{id}/items/{itemId}', { params: { path: { id: cartId, itemId } }, body: { quantity: 1 } });
    expect([data?.couponNotice, data?.couponCode, data?.discountCop, data?.totalCop]).toEqual(['minimum_not_met', null, 0, 30000]);
    const { data: reread } = await apiClient.GET('/store/carts/{id}', { params: { path: { id: cartId } } });
    expect([reread?.couponNotice, reread?.couponCode]).toEqual([null, null]);
  });

  it('avisa no_longer_valid cuando el cupón deja de servir (pausado)', async () => {
    const { cartId, itemId } = await seed(1);
    await apply(cartId, MOCK_COUPON_CODES.activePercent);
    db.coupons = db.coupons.map((coupon) => (coupon.code === MOCK_COUPON_CODES.activePercent ? { ...coupon, status: 'paused' } : coupon));
    const { data } = await apiClient.PATCH('/store/carts/{id}/items/{itemId}', { params: { path: { id: cartId, itemId } }, body: { quantity: 2 } });
    expect([data?.couponNotice, data?.couponCode]).toEqual(['no_longer_valid', null]);
  });

  it('el descuento porcentual con decimales se redondea en centésimas (mitad hacia arriba)', async () => {
    db.coupons = [
      ...db.coupons,
      {
        id: 'cpn_decimal',
        code: 'DOCEYMEDIO',
        name: '12,5 %',
        kind: 'percent',
        value: 12.5,
        minSubtotalCop: null,
        maxRedemptions: null,
        redemptionsCount: 0,
        startsAt: null,
        endsAt: null,
        status: 'active',
        createdAt: '2026-11-01T15:00:00.000Z',
      },
    ];
    const { cartId, gross } = await seed(1, 33333);
    expect(gross).toBe(33333);
    const { data } = await apply(cartId, 'DOCEYMEDIO');
    // 33333 × 12,5 % = 4166,625 → 4166,63
    expect(data?.discountCop).toBe(4166.63);
    expect(data?.totalCop).toBe(29166.37);
  });

  it('el borrador de checkout hereda el cupón del carrito y el cliente no puede fijar el descuento', async () => {
    const { cartId, gross } = await seed();
    await apply(cartId, MOCK_COUPON_CODES.activePercent);
    const discount = roundMoney(gross * 0.1);
    const { data: draft } = await apiClient.POST('/store/checkouts', { body: { cartId } });
    expect([draft?.couponCode, draft?.discountCop, draft?.totalCop]).toEqual(['BIENVENIDA10', discount, roundMoney(gross - discount)]);
    const { data: patched } = await apiClient.PATCH('/store/checkouts/{id}', {
      params: { path: { id: draft?.id ?? '' } },
      body: { ...checkoutData, discountCop: gross, couponCode: 'OTRO' },
    });
    expect([patched?.couponCode, patched?.discountCop]).toEqual(['BIENVENIDA10', discount]);
    expect(patched?.totalCop).toBe(roundMoney(gross - discount + 12000));
  });

  it('el pedido sale con descuento, código y total descontado, y suma un uso al completar (no al aplicar)', async () => {
    const { cartId, gross } = await seed();
    const before = redemptionsOf(MOCK_COUPON_CODES.activePercent);
    await apply(cartId, MOCK_COUPON_CODES.activePercent);
    expect(redemptionsOf(MOCK_COUPON_CODES.activePercent)).toBe(before);
    const { data: draft } = await apiClient.POST('/store/checkouts', { body: { cartId } });
    const checkoutId = draft?.id ?? '';
    await apiClient.PATCH('/store/checkouts/{id}', { params: { path: { id: checkoutId } }, body: checkoutData });
    const { data } = await apiClient.POST('/store/checkouts/{id}/complete', {
      params: { path: { id: checkoutId }, header: { 'Idempotency-Key': 'idem-coupon-0001' } },
    });
    const discount = roundMoney(gross * 0.1);
    expect(data?.order.couponCode).toBe('BIENVENIDA10');
    expect(data?.order.discountCop).toBe(discount);
    expect(data?.order.totalCop).toBe(roundMoney(gross - discount + (data?.order.shippingCostCop ?? 0)));
    expect(redemptionsOf(MOCK_COUPON_CODES.activePercent)).toBe(before + 1);
  });

  it('al completar vuelve a validar: un cupón que dejó de servir se quita y responde coupon_invalid', async () => {
    const { cartId } = await seed();
    await apply(cartId, MOCK_COUPON_CODES.activePercent);
    const { data: draft } = await apiClient.POST('/store/checkouts', { body: { cartId } });
    const checkoutId = draft?.id ?? '';
    await apiClient.PATCH('/store/checkouts/{id}', { params: { path: { id: checkoutId } }, body: checkoutData });
    db.coupons = db.coupons.map((coupon) => (coupon.code === MOCK_COUPON_CODES.activePercent ? { ...coupon, status: 'paused' } : coupon));
    const error = await rejection(
      apiClient.POST('/store/checkouts/{id}/complete', { params: { path: { id: checkoutId }, header: { 'Idempotency-Key': 'idem-coupon-0002' } } }),
    );
    expect(error.code).toBe('coupon_invalid');
    expect(db.carts.get(cartId)?.couponCode).toBeNull();
  });
});
