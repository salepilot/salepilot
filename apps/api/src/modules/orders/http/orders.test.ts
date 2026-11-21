import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type Role, type TestStore } from '../../../testing/harness.js';

describe('pedidos: panel, estados, inventario, totales y consulta sin cuenta', { timeout: 180_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const fresh = async (options: Parameters<Harness['newStore']>[1] = { stock: 20 }): Promise<TestStore> => h.newStore(await h.newTenant(), options);
  const status = (store: TestStore, role: Role, orderId: string, change: Record<string, unknown>) =>
    h.api(store.tenant, role, 'PATCH', `/orders/${orderId}/status`, change);
  const stockOf = async (store: TestStore): Promise<number> => {
    const product = await h.api(store.tenant, 'owner', 'GET', `/catalog/products/${store.productId}`);
    const [variant] = Array.isArray(product.body['variants']) ? product.body['variants'] : [];
    return Number(Object(variant)['quantity']);
  };
  const contactOf = (id: string) => h.docById('contacts', id);
  const items = (body: Record<string, unknown>): Array<Record<string, unknown>> =>
    Array.isArray(body['items']) ? body['items'].filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null) : [];

  describe('listado y detalle', () => {
    it('lista los pedidos del negocio, más recientes primero, y cualquier rol puede verlos', async () => {
      const store = await fresh();
      const a = await h.placeOrder(store);
      const b = await h.placeOrder(store);
      for (const role of ['owner', 'admin', 'agent', 'viewer'] as const) {
        const list = await h.api(store.tenant, role, 'GET', '/orders');
        expect(list.status).toBe(200);
        expect(items(list.body).map((order) => order['id'])).toEqual([b.orderId, a.orderId]);
      }
    });

    it('filtra por estado, estado de pago y texto, y pagina por cursor', async () => {
      const store = await fresh();
      const first = await h.placeOrder(store, { phone: '+573001110001' });
      await h.placeOrder(store, { phone: '+573001110002', paymentMethodKind: 'bank_transfer' });
      await h.placeOrder(store, { phone: '+573001110003' });
      await status(store, 'owner', first.orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' });

      expect(items((await h.api(store.tenant, 'owner', 'GET', '/orders?status=confirmed')).body)).toHaveLength(1);
      expect(items((await h.api(store.tenant, 'owner', 'GET', '/orders?paymentStatus=pending')).body)).toHaveLength(1);
      expect(items((await h.api(store.tenant, 'owner', 'GET', '/orders?paymentStatus=pay_on_delivery')).body)).toHaveLength(2);
      expect(items((await h.api(store.tenant, 'owner', 'GET', '/orders?q=3001110002')).body)).toHaveLength(1);
      expect(items((await h.api(store.tenant, 'owner', 'GET', '/orders?q=persona%20de%20prueba')).body)).toHaveLength(3);

      const page = await h.api(store.tenant, 'owner', 'GET', '/orders?limit=2');
      expect(items(page.body)).toHaveLength(2);
      const rest = await h.api(store.tenant, 'owner', 'GET', `/orders?limit=2&cursor=${encodeURIComponent(String(page.body['nextCursor']))}`);
      expect(items(rest.body)).toHaveLength(1);
      expect(rest.body['nextCursor'] ?? null).toBeNull();
    });

    it('un negocio no ve ni toca los pedidos de otro (404)', async () => {
      const a = await fresh();
      const b = await fresh();
      const order = await h.placeOrder(a);
      expect(items((await h.api(b.tenant, 'owner', 'GET', '/orders')).body)).toHaveLength(0);
      expect((await h.api(b.tenant, 'owner', 'GET', `/orders/${order.orderId}`)).status).toBe(404);
      expect((await status(b, 'owner', order.orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' })).status).toBe(404);
    });

    it('el detalle trae precios e impuestos del servidor y las aceptaciones legales', async () => {
      const store = await fresh({ priceCop: 119_000, taxRate: 19, stock: 5, deliveryCostCop: 12_000 });
      const placed = await h.placeOrder(store, { quantity: 2 });
      const detail = await h.api(store.tenant, 'admin', 'GET', `/orders/${placed.orderId}`);
      expect(detail.body).toMatchObject({
        orderStatus: 'pending_confirmation',
        paymentStatus: 'pay_on_delivery',
        subtotalCop: 200_000,
        taxAmountCop: 38_000,
        shippingCostCop: 12_000,
        totalCop: 250_000,
        shippingAddress: { city: 'Bogotá', department: 'Cundinamarca' },
      });
      expect(typeof detail.body['termsAcceptedAt']).toBe('string');
      expect(typeof detail.body['dataProcessingAcceptedAt']).toBe('string');
      expect(detail.body['paymentReference'] ?? null).toBeNull();
    });
  });

  describe('estados', () => {
    it('recorre el flujo completo: confirmar, preparar, enviar con guía y entregar', async () => {
      const store = await fresh();
      const { orderId } = await h.placeOrder(store);
      expect((await status(store, 'agent', orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' })).body['orderStatus']).toBe('confirmed');
      expect((await status(store, 'agent', orderId, { orderStatus: 'preparing', fromStatus: 'confirmed' })).body['orderStatus']).toBe('preparing');
      const shipped = await status(store, 'admin', orderId, { orderStatus: 'shipped', fromStatus: 'preparing', trackingNumber: ' GUIA-123 ', carrier: 'Servientrega' });
      expect(shipped.body).toMatchObject({ orderStatus: 'shipped', trackingNumber: 'GUIA-123', carrier: 'Servientrega' });
      expect((await status(store, 'agent', orderId, { orderStatus: 'delivered', fromStatus: 'shipped' })).body['orderStatus']).toBe('delivered');
    });

    it('una transición que no existe da 409 invalid_transition y un estado desactualizado 409 order_conflict', async () => {
      const store = await fresh();
      const { orderId } = await h.placeOrder(store);
      const skip = await status(store, 'owner', orderId, { orderStatus: 'shipped', fromStatus: 'pending_confirmation' });
      expect([skip.status, skip.body['code']]).toEqual([409, 'invalid_transition']);
      await status(store, 'owner', orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' });
      const stale = await status(store, 'owner', orderId, { orderStatus: 'preparing', fromStatus: 'pending_confirmation' });
      expect([stale.status, stale.body['code']]).toEqual([409, 'order_conflict']);
      expect(stale.body['details']).toMatchObject({ currentStatus: 'confirmed' });
    });

    it('dos cambios a la vez desde el mismo estado: uno gana y el otro recibe un 409', async () => {
      const store = await fresh();
      const { orderId } = await h.placeOrder(store);
      const results = await Promise.all([
        status(store, 'owner', orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' }),
        status(store, 'owner', orderId, { orderStatus: 'cancelled', fromStatus: 'pending_confirmation', cancelReason: 'Prueba' }),
      ]);
      expect(results.filter((result) => result.status === 200)).toHaveLength(1);
      expect(results.filter((result) => result.status === 409)).toHaveLength(1);
    });

    it('viewer no puede cambiar estados y agent no puede cancelar', async () => {
      const store = await fresh();
      const { orderId } = await h.placeOrder(store);
      expect((await status(store, 'viewer', orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' })).status).toBe(403);
      expect((await status(store, 'agent', orderId, { orderStatus: 'cancelled', fromStatus: 'pending_confirmation' })).status).toBe(403);
      expect((await status(store, 'admin', orderId, { orderStatus: 'cancelled', fromStatus: 'pending_confirmation', cancelReason: 'x' })).status).toBe(200);
    });

    it('los textos largos se rechazan con 422', async () => {
      const store = await fresh();
      const { orderId } = await h.placeOrder(store);
      await status(store, 'owner', orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' });
      await status(store, 'owner', orderId, { orderStatus: 'preparing', fromStatus: 'confirmed' });
      const long = await status(store, 'owner', orderId, { orderStatus: 'shipped', fromStatus: 'preparing', trackingNumber: 'x'.repeat(101) });
      expect(long.status).toBe(422);
    });
  });

  describe('cancelar devuelve el inventario una sola vez', () => {
    it('al cancelar, las unidades vuelven al catálogo y se guarda el motivo', async () => {
      const store = await fresh({ stock: 10 });
      const { orderId } = await h.placeOrder(store, { quantity: 4 });
      expect(await stockOf(store)).toBe(6);
      const cancelled = await status(store, 'owner', orderId, { orderStatus: 'cancelled', fromStatus: 'pending_confirmation', cancelReason: '  Cliente se arrepintió ' });
      expect(cancelled.status).toBe(200);
      expect(await stockOf(store)).toBe(10);
      const order = await h.docById('orders', orderId);
      expect(order).toMatchObject({ cancelReason: 'Cliente se arrepintió', stockReleased: true });
    });

    it('cancelar dos veces no devuelve el inventario dos veces', async () => {
      const store = await fresh({ stock: 10 });
      const { orderId } = await h.placeOrder(store, { quantity: 2 });
      await status(store, 'owner', orderId, { orderStatus: 'cancelled', fromStatus: 'pending_confirmation' });
      const again = await status(store, 'owner', orderId, { orderStatus: 'cancelled', fromStatus: 'cancelled' });
      expect(again.status).toBe(409);
      expect(await stockOf(store)).toBe(10);
    });

    it('un producto sin inventario controlado no mueve existencias', async () => {
      const store = await fresh({ stock: 3, trackInventory: false });
      const { orderId } = await h.placeOrder(store, { quantity: 2 });
      await status(store, 'owner', orderId, { orderStatus: 'cancelled', fromStatus: 'pending_confirmation' });
      expect(await stockOf(store)).toBe(3);
    });
  });

  describe('totales del contacto (5C)', () => {
    it('contra entrega solo cuenta al entregarse; cancelar un pedido entregado no existe', async () => {
      const store = await fresh({ priceCop: 100_000, stock: 10, deliveryCostCop: 0 });
      const placed = await h.placeOrder(store, { quantity: 2 });
      const order = await h.docById('orders', placed.orderId);
      const contactId = String(order?.['contactId']);
      expect(await contactOf(contactId)).toMatchObject({ totalOrdersCount: 0, totalSpentCop: 0 });

      for (const [to, from] of [['confirmed', 'pending_confirmation'], ['preparing', 'confirmed'], ['shipped', 'preparing']] as const) {
        await status(store, 'owner', placed.orderId, { orderStatus: to, fromStatus: from });
      }
      expect(await contactOf(contactId)).toMatchObject({ totalOrdersCount: 0, totalSpentCop: 0 });
      await status(store, 'owner', placed.orderId, { orderStatus: 'delivered', fromStatus: 'shipped' });
      expect(await contactOf(contactId)).toMatchObject({ totalOrdersCount: 1, totalSpentCop: 200_000 });
    });

    it('un pedido pagado cuenta y, si se cancela, deja de contar', async () => {
      const store = await fresh({ priceCop: 100_000, stock: 10, deliveryCostCop: 0 });
      const placed = await h.placeOrder(store, { paymentMethodKind: 'bank_transfer' });
      const contactId = String((await h.docById('orders', placed.orderId))?.['contactId']);
      await h.patchDoc('orders', placed.orderId, { paymentStatus: 'paid' });
      await status(store, 'owner', placed.orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' });
      expect(await contactOf(contactId)).toMatchObject({ totalOrdersCount: 1, totalSpentCop: 100_000 });
      await status(store, 'owner', placed.orderId, { orderStatus: 'cancelled', fromStatus: 'confirmed' });
      expect(await contactOf(contactId)).toMatchObject({ totalOrdersCount: 0, totalSpentCop: 0 });
    });
  });

  describe('plan vigente', () => {
    it('con la prueba vencida, cambiar un pedido da 402 trial_expired y leer sigue siendo posible', async () => {
      const store = await fresh();
      const { orderId } = await h.placeOrder(store);
      h.clock.advanceMinutes(40 * 24 * 60);
      const blocked = await status(store, 'owner', orderId, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' });
      expect([blocked.status, blocked.body['code']]).toEqual([402, 'trial_expired']);
      expect((await h.api(store.tenant, 'owner', 'GET', `/orders/${orderId}`)).status).toBe(200);
    });
  });

  describe('consultar el pedido sin cuenta', () => {
    const session = async (store: TestStore, orderId: string, token: string) =>
      h.shop(store, 'POST', `/orders/${orderId}/access-sessions`, { orderAccessToken: token });
    const cookieOf = (setCookie: string | undefined): string => (setCookie ?? '').split(';')[0] ?? '';

    it('con el token se abre una sesión por cookie httpOnly y con ella se lee el pedido', async () => {
      const store = await fresh();
      const placed = await h.placeOrder(store);
      const opened = await session(store, placed.orderId, placed.orderAccessToken);
      expect(opened.status).toBe(200);
      expect(opened.headers['set-cookie']).toMatch(/HttpOnly/i);
      expect(opened.headers['set-cookie']).toMatch(new RegExp(`order_${placed.orderId}=`));
      const read = await h.shop(store, 'GET', `/orders/${placed.orderId}`, undefined, { cookie: cookieOf(opened.headers['set-cookie']) });
      expect(read.status).toBe(200);
      expect(read.body).toMatchObject({ id: placed.orderId, orderNumber: placed.orderNumber });
      expect(read.body).not.toHaveProperty('paymentAlert');
    });

    it('sin sesión, con un token falso o con el token de otro pedido no se lee nada', async () => {
      const store = await fresh();
      const one = await h.placeOrder(store);
      const two = await h.placeOrder(store);
      expect((await h.shop(store, 'GET', `/orders/${one.orderId}`)).status).toBe(401);
      expect((await session(store, one.orderId, 'token-falso')).status).toBe(404);
      expect((await session(store, one.orderId, two.orderAccessToken)).status).toBe(404);
      const sessionOfTwo = await session(store, two.orderId, two.orderAccessToken);
      const crossed = await h.shop(store, 'GET', `/orders/${one.orderId}`, undefined, { cookie: cookieOf(sessionOfTwo.headers['set-cookie']) });
      expect(crossed.status).toBe(401);
    });

    it('el pedido de otra tienda no se abre con el host de esta (404)', async () => {
      const a = await fresh();
      const b = await fresh();
      const placed = await h.placeOrder(a);
      expect((await session(b, placed.orderId, placed.orderAccessToken)).status).toBe(404);
    });

    it('la sesión dura 30 minutos', async () => {
      const store = await fresh();
      const placed = await h.placeOrder(store);
      const opened = await session(store, placed.orderId, placed.orderAccessToken);
      const cookie = cookieOf(opened.headers['set-cookie']);
      h.clock.advanceMinutes(29);
      expect((await h.shop(store, 'GET', `/orders/${placed.orderId}`, undefined, { cookie })).status).toBe(200);
      h.clock.advanceMinutes(2);
      expect((await h.shop(store, 'GET', `/orders/${placed.orderId}`, undefined, { cookie })).status).toBe(401);
    });
  });

  describe('supresión de datos personales (Ley 1581)', () => {
    it('anonimiza al contacto y su copia en los pedidos, conserva montos y totales, y libera el teléfono', async () => {
      const store = await fresh({ priceCop: 100_000, stock: 10, deliveryCostCop: 0 });
      const placed = await h.placeOrder(store, { phone: '+573005550000' });
      const contactId = String((await h.docById('orders', placed.orderId))?.['contactId']);

      expect((await h.api(store.tenant, 'agent', 'POST', `/contacts/${contactId}/erasure`)).status).toBe(403);
      expect((await h.api(store.tenant, 'admin', 'POST', `/contacts/${contactId}/erasure`)).status).toBe(204);

      const order = await h.docById('orders', placed.orderId);
      expect(order?.['contactName']).not.toBe('Persona de Prueba');
      expect(JSON.stringify(order)).not.toContain('+573005550000');
      expect(JSON.stringify(order)).not.toContain('Calle 1');
      expect(order).toMatchObject({ totalCop: 100_000 });
      expect(order?.['shippingAddress']).toMatchObject({ city: 'Bogotá', department: 'Cundinamarca' });

      const contact = await contactOf(contactId);
      expect(contact?.['erasedAt']).not.toBeNull();
      expect(JSON.stringify(contact)).not.toContain('+573005550000');
      expect(JSON.stringify(contact)).not.toContain('persona@ejemplo.co');

      // El teléfono queda libre: una compra nueva con el mismo número crea otro contacto.
      const next = await h.placeOrder(store, { phone: '+573005550000' });
      expect(String((await h.docById('orders', next.orderId))?.['contactId'])).not.toBe(contactId);
    });
  });
});
