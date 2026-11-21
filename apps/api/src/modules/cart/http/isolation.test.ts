import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestStore } from '../../../testing/harness.js';

describe('carrito y checkout: aislamiento, permisos e idempotencia (API completa)', { timeout: 180_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const fresh = async (stock = 10): Promise<TestStore> => h.newStore(await h.newTenant(), { stock });
  const draftOf = async (store: TestStore, quantity = 1) => {
    const cartId = String((await h.shop(store, 'POST', '/carts')).body['id']);
    await h.shop(store, 'POST', `/carts/${cartId}/items`, { productId: store.productId, variantId: store.variantId, quantity });
    const id = String((await h.shop(store, 'POST', '/checkouts', { cartId })).body['id']);
    const config = await h.shop(store, 'GET', '/config');
    const filled = await h.shop(store, 'PATCH', `/checkouts/${id}`, {
      contact: { fullName: 'Persona de Prueba', email: 'persona@ejemplo.co', phone: '+573001234567' },
      shippingAddress: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', department: 'Cundinamarca', notes: '' },
      deliveryOptionId: store.deliveryOptionId,
      paymentMethodKind: 'cash_on_delivery',
      acceptTerms: true,
      acceptDataProcessing: true,
      policiesVersion: Number(config.body['policiesVersion']),
    });
    expect(filled.status).toBe(200);
    return { cartId, id };
  };
  const ordersOf = (store: TestStore) => h.countDocs('orders', { tenantId: store.tenant.tenantId });

  describe('aislamiento entre tiendas', () => {
    it('con el host de B no se lee, cambia ni completa el checkout de A (404) y no nace ningún pedido', async () => {
      const a = await fresh();
      const b = await fresh();
      const { id } = await draftOf(a);
      expect((await h.shop(b, 'PATCH', `/checkouts/${id}`, { acceptTerms: false })).status).toBe(404);
      expect((await h.shop(b, 'GET', `/checkouts/${id}/payment-methods`)).status).toBe(404);
      expect((await h.shop(b, 'POST', `/checkouts/${id}/complete`, undefined, { 'idempotency-key': 'clave-ajena-1234' })).status).toBe(404);
      expect(await ordersOf(a)).toBe(0);
      expect(await ordersOf(b)).toBe(0);
      expect((await h.shop(a, 'GET', `/checkouts/${id}/payment-methods`)).status).toBe(200);
    });

    it('B no abre un borrador con el carrito de A ni vacía su carrito (404)', async () => {
      const a = await fresh();
      const b = await fresh();
      const { cartId } = await draftOf(a);
      expect((await h.shop(b, 'POST', '/checkouts', { cartId })).status).toBe(404);
      expect((await h.shop(b, 'DELETE', `/carts/${cartId}/items/item_cualquiera`)).status).toBe(404);
      expect(Array.isArray((await h.shop(a, 'GET', `/carts/${cartId}`)).body['lines'])).toBe(true);
      expect(Object(await h.shop(a, 'GET', `/carts/${cartId}`)).body['lines']).toHaveLength(1);
    });

    it('un producto de A no entra al carrito de B: 404 y el carrito queda vacío', async () => {
      const a = await fresh();
      const b = await fresh();
      const cartId = String((await h.shop(b, 'POST', '/carts')).body['id']);
      const added = await h.shop(b, 'POST', `/carts/${cartId}/items`, { productId: a.productId, variantId: a.variantId, quantity: 1 });
      expect(added.status).toBe(404);
      expect((await h.shop(b, 'GET', `/carts/${cartId}`)).body['lines']).toEqual([]);
    });
  });

  describe('permisos', () => {
    it('la tienda es pública pero no abre el panel: sus rutas de pedidos y de negocio piden sesión (401)', async () => {
      const a = await fresh();
      expect((await h.call('GET', '/orders', undefined, { host: a.host })).status).toBe(401);
      expect((await h.call('GET', '/team/members', undefined, { host: a.host })).status).toBe(401);
    });

    it('completar sin clave de idempotencia no crea pedido', async () => {
      const a = await fresh();
      const { id } = await draftOf(a);
      const response = await h.shop(a, 'POST', `/checkouts/${id}/complete`);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(await ordersOf(a)).toBe(0);
    });
  });

  describe('idempotencia', () => {
    it('la misma clave repetida tres veces devuelve el mismo pedido y descuenta el inventario una vez', async () => {
      const a = await fresh(5);
      const { id } = await draftOf(a, 2);
      const headers = { 'idempotency-key': 'clave-fija-1234' };
      const results = [];
      for (let i = 0; i < 3; i += 1) results.push(await h.shop(a, 'POST', `/checkouts/${id}/complete`, undefined, headers));
      expect(results.map((r) => r.status)).toEqual([results[0]?.status, results[0]?.status, results[0]?.status]);
      expect(new Set(results.map((r) => Object(r.body['order'])['id'])).size).toBe(1);
      expect(await ordersOf(a)).toBe(1);
      const product = await h.api(a.tenant, 'owner', 'GET', `/catalog/products/${a.productId}`);
      const [variant] = Array.isArray(product.body['variants']) ? product.body['variants'] : [];
      expect(Number(Object(variant)['quantity'])).toBe(3);
    });

    it('dos negocios completando a la vez no mezclan pedidos ni numeración', async () => {
      const a = await fresh();
      const b = await fresh();
      const [da, db] = [await draftOf(a), await draftOf(b)];
      const [ra, rb] = await Promise.all([
        h.shop(a, 'POST', `/checkouts/${da.id}/complete`, undefined, { 'idempotency-key': 'clave-a-123456' }),
        h.shop(b, 'POST', `/checkouts/${db.id}/complete`, undefined, { 'idempotency-key': 'clave-b-123456' }),
      ]);
      expect([ra.status, rb.status]).toEqual([200, 200]);
      expect(Object(ra.body['order'])['id']).not.toBe(Object(rb.body['order'])['id']);
      expect([await ordersOf(a), await ordersOf(b)]).toEqual([1, 1]);
    });
  });

  describe('plan vigente', () => {
    // Decisión: la tienda pública sigue vendiendo con la suscripción cancelada o vencida (el estado mostrado del negocio sigue «activo»;
    // el comprador no paga un problema de cobro del negocio). Esta prueba la fija; ver docs/backend/decisiones.md, «R4».
    it('con la suscripción cancelada, la tienda pública sigue completando compras', async () => {
      const a = await fresh();
      const { id } = await draftOf(a);
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: a.tenant.tenantId }, { $set: { status: 'canceled' } });
      const response = await h.shop(a, 'POST', `/checkouts/${id}/complete`, undefined, { 'idempotency-key': 'clave-plan-1234' });
      expect([response.status, response.body['code']]).toEqual([200, undefined]);
    });
  });
});
