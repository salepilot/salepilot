import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';

/**
 * Escenarios de checkout que antes se activaban con el panel de escenarios del mock del panel. Ahora se prueban contra el API
 * real (Mongo en memoria y simulador de la pasarela). Mapa completo:
 *
 *  - Sin stock al pagar ........ cart.test.ts («nunca vende de más…», «inventario controlado…») y doubleSubmit.test.ts
 *  - Cambió el precio .......... cart.test.ts («si el precio cambió desde que armó el carrito: 409 price_changed…»)
 *  - Cambió el envío ........... shippingQuote.test.ts
 *  - Dirección sin cobertura ... este archivo (sin opción de entrega disponible: 422 por campo)
 *  - Pago rechazado ............ payments/http/charges.test.ts («un rechazo de un intento pendiente deja el pedido fallido…»)
 *  - Pago pendiente ............ payments/http/charges.test.ts («PENDING no cambia nada…») y cart.test.ts (transferencia)
 *  - Tiempo agotado ............ payments/http/charges.test.ts («con Wompi caído responde 503…», «el trabajo cierra los intentos vencidos…»)
 *  - Pago contra entrega ....... cart.test.ts («contra entrega: pedido pending_confirmation…»)
 */
describe('escenario de checkout: dirección sin cobertura', { timeout: 180_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  it('sin una opción de entrega disponible el pedido no se crea y el error dice qué elegir', async () => {
    const store = await h.newStore(await h.newTenant(), { stock: 5 });
    const cartId = String((await h.shop(store, 'POST', '/carts')).body['id']);
    await h.shop(store, 'POST', `/carts/${cartId}/items`, { productId: store.productId, variantId: store.variantId, quantity: 1 });
    const checkoutId = String((await h.shop(store, 'POST', '/checkouts', { cartId })).body['id']);
    const policiesVersion = Number((await h.shop(store, 'GET', '/config')).body['policiesVersion']);
    // El negocio deja de ofrecer envío a esa zona: ninguna opción de entrega habilitada.
    await h.mongo.db.collection('store_settings').updateOne({ tenantId: store.tenant.tenantId }, { $set: { 'deliveryOptions.$[].isEnabled': false } });
    await h.shop(store, 'PATCH', `/checkouts/${checkoutId}`, {
      contact: { fullName: 'Persona de Prueba', email: 'cobertura@ejemplo.co', phone: '+573003330002' },
      shippingAddress: { addressLine: 'Vereda Lejana km 40', city: 'Leticia', department: 'Amazonas', notes: '' },
      deliveryOptionId: store.deliveryOptionId,
      paymentMethodKind: 'cash_on_delivery',
      acceptTerms: true,
      acceptDataProcessing: true,
      policiesVersion,
    });
    const complete = await h.shop(store, 'POST', `/checkouts/${checkoutId}/complete`, undefined, { 'idempotency-key': `clave-cobertura-${checkoutId}` });
    expect(complete.status).toBe(422);
    expect(JSON.stringify(complete.body)).toContain('deliveryOptionId');
    expect(await h.countDocs('orders', { tenantId: store.tenant.tenantId })).toBe(0);
  });
});
