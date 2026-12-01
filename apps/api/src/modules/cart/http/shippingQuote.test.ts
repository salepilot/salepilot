import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';

describe('el envío que se cobra es el que se mostró', { timeout: 180_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  it('si el negocio lo cambia antes de confirmar, avisa con 409 y la segunda confirmación acepta el nuevo', async () => {
    const store = await h.newStore(await h.newTenant(), { stock: 5, deliveryCostCop: 8_000 });
    const cartId = String((await h.shop(store, 'POST', '/carts')).body['id']);
    await h.shop(store, 'POST', `/carts/${cartId}/items`, { productId: store.productId, variantId: store.variantId, quantity: 1 });
    const checkoutId = String((await h.shop(store, 'POST', '/checkouts', { cartId })).body['id']);
    const policiesVersion = Number((await h.shop(store, 'GET', '/config')).body['policiesVersion']);
    const form = {
      contact: { fullName: 'Persona de Prueba', email: 'envio@ejemplo.co', phone: '+573003330001' },
      shippingAddress: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', department: 'Cundinamarca', notes: '' },
      deliveryOptionId: store.deliveryOptionId,
      paymentMethodKind: 'cash_on_delivery',
      acceptTerms: true,
      acceptDataProcessing: true,
      policiesVersion,
    };
    await h.shop(store, 'PATCH', `/checkouts/${checkoutId}`, form);
    // El negocio sube el envío; la tienda vuelve a enviar el formulario, como hace justo antes de confirmar.
    await h.mongo.db.collection('store_settings').updateOne({ tenantId: store.tenant.tenantId }, { $set: { 'deliveryOptions.0.costCop': 15_000 } });
    await h.shop(store, 'PATCH', `/checkouts/${checkoutId}`, form);
    const complete = () => h.shop(store, 'POST', `/checkouts/${checkoutId}/complete`, undefined, { 'idempotency-key': `clave-envio-${checkoutId}` });

    const first = await complete();
    expect(first.status).toBe(409);
    expect(first.body).toMatchObject({ code: 'shipping_changed', details: { oldShippingCostCop: 8_000, newShippingCostCop: 15_000 } });

    const second = await complete();
    expect(second.status).toBe(200);
    expect(Object(second.body['order'])['shippingCostCop']).toBe(15_000);
  });
});
