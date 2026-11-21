import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type Role, type TestStore } from '../../../testing/harness.js';

describe('pedidos: aislamiento, permisos por rol y plan (API completa)', { timeout: 180_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const fresh = async (): Promise<TestStore> => h.newStore(await h.newTenant(), { stock: 20 });
  const status = (store: TestStore, role: Role, orderId: string, change: Record<string, unknown>) =>
    h.api(store.tenant, role, 'PATCH', `/orders/${orderId}/status`, change);
  const ids = (body: Record<string, unknown>): unknown[] =>
    Array.isArray(body['items']) ? body['items'].map((item) => Object(item)['id']) : [];
  const stockOf = async (store: TestStore): Promise<number> => {
    const product = await h.api(store.tenant, 'owner', 'GET', `/catalog/products/${store.productId}`);
    const [variant] = Array.isArray(product.body['variants']) ? product.body['variants'] : [];
    return Number(Object(variant)['quantity']);
  };

  describe('aislamiento entre negocios', () => {
    it('el tenant B no ve los pedidos de A en el listado, con ni sin filtros ni búsqueda', async () => {
      const a = await fresh();
      const b = await fresh();
      const order = await h.placeOrder(a);
      const own = await h.placeOrder(b);
      expect(ids((await h.api(a.tenant, 'owner', 'GET', '/orders')).body)).toEqual([order.orderId]);
      expect(ids((await h.api(b.tenant, 'owner', 'GET', '/orders')).body)).toEqual([own.orderId]);
      for (const query of ['?orderStatus=pending_confirmation', `?q=${order.orderNumber}`, '?paymentStatus=pending']) {
        expect(ids((await h.api(b.tenant, 'owner', 'GET', `/orders${query}`)).body), query).not.toContain(order.orderId);
      }
    });

    it('B no cambia ni cancela el pedido de A (404) y el pedido y el inventario de A quedan intactos', async () => {
      const a = await fresh();
      const b = await fresh();
      const { orderId } = await h.placeOrder(a, { quantity: 2 });
      const stockBefore = await stockOf(a);
      for (const change of [
        { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' },
        { orderStatus: 'cancelled', fromStatus: 'pending_confirmation', cancelReason: 'intento ajeno' },
      ]) {
        expect((await status(b, 'owner', orderId, change)).status).toBe(404);
      }
      const after = await h.api(a.tenant, 'owner', 'GET', `/orders/${orderId}`);
      expect(after.body['orderStatus']).toBe('pending_confirmation');
      expect(await stockOf(a)).toBe(stockBefore);
    });

    it('el tenantId de una cabecera o del cuerpo no cambia el negocio: manda el token', async () => {
      const a = await fresh();
      const b = await fresh();
      const { orderId } = await h.placeOrder(a);
      const spoofed = await h.api(b.tenant, 'owner', 'GET', `/orders/${orderId}`, undefined, { 'x-tenant-id': a.tenant.tenantId });
      expect(spoofed.status).toBe(404);
      const body = { orderStatus: 'confirmed', fromStatus: 'pending_confirmation', tenantId: a.tenant.tenantId };
      expect((await h.api(b.tenant, 'owner', 'PATCH', `/orders/${orderId}/status`, body)).status).not.toBe(200);
      expect((await h.api(a.tenant, 'owner', 'GET', `/orders/${orderId}`)).body['orderStatus']).toBe('pending_confirmation');
    });

    it('sin sesión no se lee ni se cambia ningún pedido (401)', async () => {
      const a = await fresh();
      const { orderId } = await h.placeOrder(a);
      expect((await h.call('GET', '/orders')).status).toBe(401);
      expect((await h.call('GET', `/orders/${orderId}`)).status).toBe(401);
      expect((await h.call('PATCH', `/orders/${orderId}/status`, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' })).status).toBe(401);
    });
  });

  describe('permisos por rol', () => {
    it('los cuatro roles leen el listado y el detalle', async () => {
      const a = await fresh();
      const { orderId } = await h.placeOrder(a);
      for (const role of ['owner', 'admin', 'agent', 'viewer'] as const) {
        expect((await h.api(a.tenant, role, 'GET', '/orders')).status, role).toBe(200);
        expect((await h.api(a.tenant, role, 'GET', `/orders/${orderId}`)).status, role).toBe(200);
      }
    });

    it('owner y admin cancelan; agent y viewer no, y su intento no cambia el pedido', async () => {
      const a = await fresh();
      for (const [role, expected] of [['viewer', 403], ['agent', 403], ['admin', 200], ['owner', 200]] as const) {
        const { orderId } = await h.placeOrder(a);
        const response = await status(a, role, orderId, { orderStatus: 'cancelled', fromStatus: 'pending_confirmation', cancelReason: 'prueba de rol' });
        expect(response.status, role).toBe(expected);
        const state = (await h.api(a.tenant, 'owner', 'GET', `/orders/${orderId}`)).body['orderStatus'];
        expect(state, role).toBe(expected === 200 ? 'cancelled' : 'pending_confirmation');
      }
    });

    it('agent sí avanza el flujo (confirmar) y viewer no puede confirmar', async () => {
      const a = await fresh();
      const { orderId } = await h.placeOrder(a);
      expect((await status(a, 'viewer', orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' })).status).toBe(403);
      expect((await status(a, 'agent', orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' })).body).toMatchObject({ orderStatus: 'confirmed' });
    });
  });

  describe('plan vigente', () => {
    it('solo el negocio con la suscripción cancelada recibe 402; el otro sigue escribiendo', async () => {
      const a = await fresh();
      const b = await fresh();
      const orderA = await h.placeOrder(a);
      const orderB = await h.placeOrder(b);
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: a.tenant.tenantId }, { $set: { status: 'canceled' } });
      const blocked = await status(a, 'owner', orderA.orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' });
      expect([blocked.status, blocked.body['code']]).toEqual([402, 'trial_expired']);
      expect((await status(b, 'owner', orderB.orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' })).status).toBe(200);
      expect((await h.api(a.tenant, 'viewer', 'GET', `/orders/${orderA.orderId}`)).status).toBe(200);
    });
  });

  describe('idempotencia', () => {
    it('dos cancelaciones simultáneas: una gana, la otra recibe 409 y el inventario vuelve una sola vez', async () => {
      const a = await fresh();
      const { orderId } = await h.placeOrder(a, { quantity: 3 });
      expect(await stockOf(a)).toBe(17);
      const change = { orderStatus: 'cancelled', fromStatus: 'pending_confirmation', cancelReason: 'doble clic' };
      const results = await Promise.all([status(a, 'owner', orderId, change), status(a, 'owner', orderId, change)]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(await stockOf(a)).toBe(20);
    });
  });
});
