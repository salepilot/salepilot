import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';

describe('doble envío de la compra con la última unidad', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  it('las dos peticiones del mismo borrador reciben el mismo pedido y el inventario se descuenta una vez', async () => {
    const store = await h.newStore(await h.newTenant(), { stock: 1 });
    const cart = await h.shop(store, 'POST', '/carts');
    const cartId = String(cart.body['id']);
    await h.shop(store, 'POST', `/carts/${cartId}/items`, { productId: store.productId, variantId: store.variantId, quantity: 1 });
    const draft = await h.shop(store, 'POST', '/checkouts', { cartId });
    const checkoutId = String(draft.body['id']);
    const config = await h.shop(store, 'GET', '/config');
    const filled = await h.shop(store, 'PATCH', `/checkouts/${checkoutId}`, {
      contact: { fullName: 'Persona de Prueba', email: 'persona@ejemplo.co', phone: '+573001234567' },
      shippingAddress: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', department: 'Cundinamarca', notes: '' },
      deliveryOptionId: store.deliveryOptionId,
      paymentMethodKind: 'cash_on_delivery',
      acceptTerms: true,
      acceptDataProcessing: true,
      policiesVersion: Number(config.body['policiesVersion']),
    });
    expect(filled.status).toBe(200);

    const complete = (key: string) => h.shop(store, 'POST', `/checkouts/${checkoutId}/complete`, undefined, { 'idempotency-key': key }, '10.7.0.1');
    const [first, second] = await Promise.all([complete('clave-doble-001'), complete('clave-doble-002')]);

    expect([first.status, second.status]).toEqual([200, 200]);
    expect(Object(first.body['order'])['id']).toBe(Object(second.body['order'])['id']);
    expect(await h.countDocs('orders', { tenantId: store.tenant.tenantId })).toBe(1);
    const product = await h.api(store.tenant, 'owner', 'GET', `/catalog/products/${store.productId}`);
    expect(Object(Object(product.body['variants'])[0])['quantity']).toBe(0);
  });

  it('otra persona que compra la última unidad sigue recibiendo «agotado»', async () => {
    const store = await h.newStore(await h.newTenant(), { stock: 1 });
    await h.placeOrder(store, { quantity: 1, phone: '+573001110101' });
    const cart = await h.shop(store, 'POST', '/carts');
    const added = await h.shop(store, 'POST', `/carts/${String(cart.body['id'])}/items`, { productId: store.productId, variantId: store.variantId, quantity: 1 });
    expect(added.status).toBe(409);
    expect(added.body['code']).toBe('out_of_stock');
  });
});
