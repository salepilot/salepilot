import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { connectWompi, startHarness, type Harness, type TestStore } from '../../../testing/harness.js';

describe('carrito y checkout de la tienda (API completa, Mongo en memoria)', { timeout: 180_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });
  beforeEach(() => {
    h.sim.reset();
  });

  const fresh = async (options: Parameters<Harness['newStore']>[1] = {}): Promise<TestStore> => h.newStore(await h.newTenant(), options);
  const newCart = async (store: TestStore): Promise<string> => String((await h.shop(store, 'POST', '/carts')).body['id']);
  const addItem = (store: TestStore, cartId: string, quantity: number, extra: Record<string, unknown> = {}) =>
    h.shop(store, 'POST', `/carts/${cartId}/items`, { productId: store.productId, variantId: store.variantId, quantity, ...extra });
  /** Cuerpo para `PATCH /catalog/products/{id}` a partir del producto actual, con los cambios indicados. */
  const productChange = async (store: TestStore, change: (variant: Record<string, unknown>) => Record<string, unknown>, extra: Record<string, unknown> = {}) => {
    const current = (await h.api(store.tenant, 'owner', 'GET', `/catalog/products/${store.productId}`)).body;
    const variants = Array.isArray(current['variants']) ? current['variants'] : [];
    const keep = ['title', 'slug', 'descriptionHtml', 'status', 'categoryId', 'collectionIds', 'tags', 'images', 'seoTitle', 'seoDescription', 'optionNames', 'trackInventory', 'tax'];
    return h.api(store.tenant, 'owner', 'PATCH', `/catalog/products/${store.productId}`, {
      ...Object.fromEntries(keep.map((key) => [key, current[key]])),
      variants: variants.map((variant) => {
        const v = Object(variant);
        return change({ id: v.id, title: v.title, sku: v.sku, priceCop: v.priceCop, compareAtPriceCop: v.compareAtPriceCop, quantity: v.quantity, options: v.options });
      }),
      ...extra,
    });
  };
  const stockOf = async (store: TestStore): Promise<number> => {
    const product = await h.api(store.tenant, 'owner', 'GET', `/catalog/products/${store.productId}`);
    const [variant] = Array.isArray(product.body['variants']) ? product.body['variants'] : [];
    return Number(Object(variant)['quantity']);
  };

  describe('tienda y carrito', () => {
    it('una tienda en borrador o un host desconocido dan 404 store_unavailable', async () => {
      const store = await fresh();
      await h.mongo.db.collection('store_settings').updateOne({ tenantId: store.tenant.tenantId }, { $set: { status: 'draft' } });
      const draft = await h.shop(store, 'POST', '/carts');
      expect([draft.status, draft.body['code']]).toEqual([404, 'store_unavailable']);
      const unknown = await h.shop({ ...store, host: 'no-existe.localhost' }, 'POST', '/carts');
      expect([unknown.status, unknown.body['code']]).toEqual([404, 'store_unavailable']);
    });

    it('crea un carrito vacío con id opaco', async () => {
      const store = await fresh();
      const cart = await h.shop(store, 'POST', '/carts');
      expect(cart.status).toBe(201);
      expect(cart.body).toMatchObject({ lines: [], subtotalCop: 0, taxAmountCop: 0, totalCop: 0 });
      expect(String(cart.body['id'])).toMatch(/^cart_[A-Za-z0-9_-]{20,}$/);
    });

    it('el servidor pone precio e impuesto incluido: la persona no envía ningún precio', async () => {
      const store = await fresh({ priceCop: 119_000, taxRate: 19 });
      const cartId = await newCart(store);
      const cart = await addItem(store, cartId, 2, { priceCop: 1 });
      expect(cart.status).toBe(200);
      expect(cart.body).toMatchObject({ totalCop: 238_000, subtotalCop: 200_000, taxAmountCop: 38_000 });
      expect(Object(Array.isArray(cart.body['lines']) ? cart.body['lines'][0] : {})).toMatchObject({ quantity: 2, unitPriceCop: 119_000 });
    });

    it('agregar lo mismo dos veces suma la cantidad en una sola línea', async () => {
      const store = await fresh();
      const cartId = await newCart(store);
      await addItem(store, cartId, 1);
      const cart = await addItem(store, cartId, 2);
      expect(Array.isArray(cart.body['lines']) ? cart.body['lines'] : []).toHaveLength(1);
      expect(Object(Array.isArray(cart.body['lines']) ? cart.body['lines'][0] : {})['quantity']).toBe(3);
    });

    it('cantidades inválidas dan 422 y un producto desconocido 404', async () => {
      const store = await fresh();
      const cartId = await newCart(store);
      for (const quantity of [0, -1, 1.5, 100]) expect((await addItem(store, cartId, quantity)).status).toBe(422);
      expect((await addItem(store, cartId, 1, { productId: 'prd_no_existe' })).status).toBe(404);
    });

    it('el inventario controlado limita: sobre el stock 409 insufficient_stock; sin existencias 409 out_of_stock', async () => {
      const store = await fresh({ stock: 3 });
      const cartId = await newCart(store);
      const over = await addItem(store, cartId, 4);
      expect([over.status, over.body['code']]).toEqual([409, 'insufficient_stock']);
      expect(over.body['details']).toMatchObject({ available: 3 });
      expect((await addItem(store, cartId, 3)).status).toBe(200);
      const more = await addItem(store, cartId, 1);
      expect(more.body['code']).toBe('insufficient_stock');

      const empty = await fresh({ stock: 0 });
      const emptyCart = await newCart(empty);
      expect((await addItem(empty, emptyCart, 1)).body['code']).toBe('out_of_stock');
    });

    it('sin inventario controlado no hay tope de existencias', async () => {
      const store = await fresh({ stock: 0, trackInventory: false });
      expect((await addItem(store, await newCart(store), 10)).status).toBe(200);
    });

    it('cambiar la cantidad y quitar una línea; una línea desconocida da 404', async () => {
      const store = await fresh({ stock: 10 });
      const cartId = await newCart(store);
      const added = await addItem(store, cartId, 1);
      const itemId = String(Object(Array.isArray(added.body['lines']) ? added.body['lines'][0] : {})['itemId']);
      const updated = await h.shop(store, 'PATCH', `/carts/${cartId}/items/${itemId}`, { quantity: 4 });
      expect(updated.body).toMatchObject({ totalCop: 4 * store.priceCop });
      expect((await h.shop(store, 'PATCH', `/carts/${cartId}/items/${itemId}`, { quantity: 11 })).body['code']).toBe('insufficient_stock');
      expect((await h.shop(store, 'DELETE', `/carts/${cartId}/items/${itemId}`)).body).toMatchObject({ lines: [], totalCop: 0 });
      expect((await h.shop(store, 'DELETE', `/carts/${cartId}/items/item_no_existe`)).status).toBe(404);
    });

    it('un carrito es de su tienda: con el host de otra tienda da 404', async () => {
      const a = await fresh();
      const b = await fresh();
      const cartId = await newCart(a);
      expect((await h.shop(a, 'GET', `/carts/${cartId}`)).status).toBe(200);
      expect((await h.shop(b, 'GET', `/carts/${cartId}`)).status).toBe(404);
      expect((await addItem(b, cartId, 1)).status).toBe(404);
    });

    it('un carrito vencido da 404 y usarlo renueva el plazo', async () => {
      const store = await fresh();
      const cartId = await newCart(store);
      h.clock.advanceMinutes(29 * 24 * 60);
      expect((await h.shop(store, 'GET', `/carts/${cartId}`)).status).toBe(200);
      h.clock.advanceMinutes(29 * 24 * 60);
      expect((await h.shop(store, 'GET', `/carts/${cartId}`)).status).toBe(200);
      h.clock.advanceMinutes(31 * 24 * 60);
      expect((await h.shop(store, 'GET', `/carts/${cartId}`)).status).toBe(404);
    });

    it('cambios simultáneos al mismo carrito: cada uno gana o pide reintentar, y no se pierde ninguno', async () => {
      const store = await fresh({ stock: 50 });
      const cartId = await newCart(store);
      const results = await Promise.all(Array.from({ length: 4 }, () => addItem(store, cartId, 1)));
      const accepted = results.filter((result) => result.status === 200).length;
      for (const result of results.filter((candidate) => candidate.status !== 200)) expect(result.body['code']).toBe('version_conflict');
      const cart = await h.shop(store, 'GET', `/carts/${cartId}`);
      expect(Object(Array.isArray(cart.body['lines']) ? cart.body['lines'][0] : {})['quantity']).toBe(accepted);
    });

    it('crear carritos se limita por IP: el 61 de una hora da 429', async () => {
      const store = await fresh();
      const ip = '10.77.0.1';
      let last = await h.shop(store, 'POST', '/carts', undefined, {}, ip);
      for (let i = 1; i < 60; i += 1) last = await h.shop(store, 'POST', '/carts', undefined, {}, ip);
      expect(last.status).toBe(201);
      const blocked = await h.shop(store, 'POST', '/carts', undefined, {}, ip);
      expect(blocked.status).toBe(429);
      expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    });
  });

  describe('borrador de checkout', () => {
    const draftFor = async (store: TestStore, quantity = 1) => {
      const cartId = await newCart(store);
      await addItem(store, cartId, quantity);
      const draft = await h.shop(store, 'POST', '/checkouts', { cartId });
      return { cartId, draft, id: String(draft.body['id']) };
    };

    it('un carrito vacío no abre borrador (422)', async () => {
      const store = await fresh();
      const empty = await h.shop(store, 'POST', '/checkouts', { cartId: await newCart(store) });
      expect([empty.status, empty.body['code']]).toEqual([422, 'validation_failed']);
    });

    it('pedirlo otra vez para el mismo carrito devuelve el mismo borrador', async () => {
      const store = await fresh();
      const { cartId, draft } = await draftFor(store);
      expect(draft.status).toBe(201);
      const again = await h.shop(store, 'POST', '/checkouts', { cartId });
      expect(again.body['id']).toBe(draft.body['id']);
    });

    it('la compra mínima de la tienda bloquea con 422 minimum_order_not_met y sus cifras', async () => {
      const store = await fresh({ priceCop: 100_000 });
      await h.mongo.db.collection('store_settings').updateOne({ tenantId: store.tenant.tenantId }, { $set: { 'purchaseRules.minimumOrderCop': 250_000 } });
      const cartId = await newCart(store);
      await addItem(store, cartId, 1);
      const blocked = await h.shop(store, 'POST', '/checkouts', { cartId });
      expect([blocked.status, blocked.body['code']]).toEqual([422, 'minimum_order_not_met']);
      expect(blocked.body['details']).toMatchObject({ minimumOrderCop: 250_000, subtotalCop: 100_000 });
      await addItem(store, cartId, 2);
      expect((await h.shop(store, 'POST', '/checkouts', { cartId })).status).toBe(201);
    });

    it.each([
      ['contact.email', { contact: { email: 'no-es-correo' } }],
      ['contact.phone', { contact: { phone: '3001234567' } }],
      ['contact.fullName', { contact: { fullName: 'A' } }],
      ['deliveryOptionId', { deliveryOptionId: 'del_no_existe' }],
      ['paymentMethodKind', { paymentMethodKind: 'hosted_redirect' }],
    ])('rechaza con 422 y señala el campo %s', async (field, change) => {
      const store = await fresh();
      const { id } = await draftFor(store);
      const bad = await h.shop(store, 'PATCH', `/checkouts/${id}`, change);
      expect([bad.status, bad.body['code']]).toEqual([422, 'validation_failed']);
      expect(JSON.stringify(bad.body['details'])).toContain(field);
    });

    it('cambios parciales: solo se actualiza lo que llega', async () => {
      const store = await fresh();
      const { id } = await draftFor(store);
      await h.shop(store, 'PATCH', `/checkouts/${id}`, { contact: { fullName: 'Persona de Prueba', email: 'p@ejemplo.co', phone: '+573001234567' } });
      const next = await h.shop(store, 'PATCH', `/checkouts/${id}`, { deliveryOptionId: store.deliveryOptionId });
      expect(next.body).toMatchObject({ deliveryOptionId: store.deliveryOptionId, contact: { fullName: 'Persona de Prueba', phone: '+573001234567' } });
    });

    it('el total suma el envío de la opción elegida y el envío gratis lo deja en 0', async () => {
      const store = await fresh({ priceCop: 100_000, deliveryCostCop: 12_000 });
      const { id } = await draftFor(store, 1);
      const chosen = await h.shop(store, 'PATCH', `/checkouts/${id}`, { deliveryOptionId: store.deliveryOptionId });
      expect(chosen.body['totalCop']).toBe(112_000);
      await h.mongo.db.collection('store_settings').updateOne({ tenantId: store.tenant.tenantId }, { $set: { 'purchaseRules.freeShippingFromCop': 100_000 } });
      const options = await h.shop(store, 'GET', `/checkouts/${id}/delivery-options`);
      expect(Object(Array.isArray(options.body['items']) ? options.body['items'][0] : {})['costCop']).toBe(0);
      const again = await h.shop(store, 'PATCH', `/checkouts/${id}`, { deliveryOptionId: store.deliveryOptionId });
      expect(again.body['totalCop']).toBe(100_000);
    });

    it('los métodos de pago reflejan la tienda: con Wompi conectado el pago en línea va primero', async () => {
      const store = await fresh();
      const { id } = await draftFor(store);
      const before = await h.shop(store, 'GET', `/checkouts/${id}/payment-methods`);
      const kinds = (body: Record<string, unknown>) => (Array.isArray(body['items']) ? body['items'].map((item) => String(Object(item)['kind'])) : []);
      expect(kinds(before.body).sort()).toEqual(['bank_transfer', 'cash_on_delivery']);
      expect((await connectWompi(h, store.tenant)).status).toBe(200);
      const after = await h.shop(store, 'GET', `/checkouts/${id}/payment-methods`);
      expect(kinds(after.body)[0]).toBe('hosted_redirect');
    });

    it('un borrador vence a las 2 horas sin cambios (404) y cada cambio renueva el plazo', async () => {
      const store = await fresh();
      const { id } = await draftFor(store);
      h.clock.advanceMinutes(100);
      expect((await h.shop(store, 'PATCH', `/checkouts/${id}`, { deliveryOptionId: store.deliveryOptionId })).status).toBe(200);
      h.clock.advanceMinutes(100);
      expect((await h.shop(store, 'PATCH', `/checkouts/${id}`, { deliveryOptionId: store.deliveryOptionId })).status).toBe(200);
      h.clock.advanceMinutes(121);
      expect((await h.shop(store, 'PATCH', `/checkouts/${id}`, { deliveryOptionId: store.deliveryOptionId })).status).toBe(404);
    });
  });

  describe('completar el checkout', () => {
    const readyDraft = async (store: TestStore, quantity = 1, kind: 'cash_on_delivery' | 'bank_transfer' = 'cash_on_delivery') => {
      const cartId = await newCart(store);
      await addItem(store, cartId, quantity);
      const id = String((await h.shop(store, 'POST', '/checkouts', { cartId })).body['id']);
      const config = await h.shop(store, 'GET', '/config');
      const filled = await h.shop(store, 'PATCH', `/checkouts/${id}`, {
        contact: { fullName: 'Persona de Prueba', email: 'persona@ejemplo.co', phone: '+573001234567' },
        shippingAddress: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', department: 'Cundinamarca', notes: '' },
        deliveryOptionId: store.deliveryOptionId,
        paymentMethodKind: kind,
        acceptTerms: true,
        acceptDataProcessing: true,
        policiesVersion: Number(config.body['policiesVersion']),
      });
      expect(filled.status).toBe(200);
      return { cartId, id, policiesVersion: Number(config.body['policiesVersion']) };
    };
    const complete = (store: TestStore, id: string, key: string | null = `clave-${id}`) =>
      h.shop(store, 'POST', `/checkouts/${id}/complete`, undefined, key === null ? {} : { 'idempotency-key': key });

    it('contra entrega: pedido pending_confirmation y pay_on_delivery, total = productos + envío, inventario descontado', async () => {
      const store = await fresh({ priceCop: 100_000, stock: 5, deliveryCostCop: 12_000 });
      const { id } = await readyDraft(store, 2);
      const done = await complete(store, id);
      expect(done.status).toBe(200);
      expect(done.body['order']).toMatchObject({ orderStatus: 'pending_confirmation', paymentStatus: 'pay_on_delivery', paymentMethodKind: 'cash_on_delivery', totalCop: 212_000, shippingCostCop: 12_000, estimatedDelivery: '2 a 4 días hábiles' });
      expect(String(done.body['orderAccessToken']).length).toBeGreaterThan(20);
      expect(done.body['paymentUrl'] ?? null).toBeNull();
      expect(await stockOf(store)).toBe(3);
    });

    it('transferencia: el pago queda pending y la respuesta lleva las instrucciones del negocio', async () => {
      const store = await fresh();
      const { id } = await readyDraft(store, 1, 'bank_transfer');
      const done = await complete(store, id);
      expect(done.body['order']).toMatchObject({ paymentStatus: 'pending', paymentMethodKind: 'bank_transfer' });
      expect(JSON.stringify(done.body['paymentInstructions'])).toContain('Banco de Prueba');
    });

    it('con pasarela conectada, el pedido de pago en línea nace pending y devuelve la dirección de pago', async () => {
      const store = await fresh({ priceCop: 100_000 });
      await connectWompi(h, store.tenant);
      const { id } = await readyDraft(store, 1, 'cash_on_delivery');
      await h.shop(store, 'PATCH', `/checkouts/${id}`, { paymentMethodKind: 'hosted_redirect' });
      const done = await complete(store, id);
      expect(done.body['order']).toMatchObject({ paymentStatus: 'pending', paymentMethodKind: 'hosted_redirect' });
      const url = new URL(String(done.body['paymentUrl']));
      expect(url.searchParams.get('amount-in-cents')).toBe(String(Number(Object(done.body['order'])['totalCop']) * 100));
      const again = await complete(store, id, 'otra-clave-distinta');
      expect(again.body['paymentUrl']).toBe(done.body['paymentUrl']);
    });

    it('exige la clave de idempotencia y todos los datos, con details.fields', async () => {
      const store = await fresh();
      const { id } = await readyDraft(store);
      expect((await complete(store, id, null)).status).toBe(422);
      expect((await complete(store, id, 'corta')).status).toBe(422);

      const cartId = await newCart(store);
      await addItem(store, cartId, 1);
      const bare = String((await h.shop(store, 'POST', '/checkouts', { cartId })).body['id']);
      const incomplete = await complete(store, bare);
      expect(incomplete.status).toBe(422);
      const fields = JSON.stringify(incomplete.body['details']);
      for (const field of ['contact.fullName', 'contact.email', 'shippingAddress.addressLine', 'deliveryOptionId', 'paymentMethodKind', 'acceptTerms', 'acceptDataProcessing']) {
        expect(fields).toContain(field);
      }
    });

    it('sin aceptar términos o tratamiento de datos no hay pedido', async () => {
      const store = await fresh();
      const { id } = await readyDraft(store);
      await h.shop(store, 'PATCH', `/checkouts/${id}`, { acceptTerms: false });
      const refused = await complete(store, id);
      expect(refused.status).toBe(422);
      expect(JSON.stringify(refused.body['details'])).toContain('acceptTerms');
      expect(await h.mongo.db.collection('orders').countDocuments({ tenantId: store.tenant.tenantId })).toBe(0);
    });

    it('si las políticas cambiaron desde que se aceptaron: 409 policies_changed', async () => {
      const store = await fresh();
      const { id } = await readyDraft(store);
      await h.mongo.db.collection('store_settings').updateOne({ tenantId: store.tenant.tenantId }, { $inc: { policiesVersion: 1 } });
      const changed = await complete(store, id);
      expect([changed.status, changed.body['code']]).toEqual([409, 'policies_changed']);
      expect(changed.body['details']).toHaveProperty('currentVersion');
    });

    it('repetir la llamada (con cualquier clave) devuelve el mismo pedido y descuenta el inventario una vez', async () => {
      const store = await fresh({ stock: 5 });
      const { id } = await readyDraft(store, 2);
      const first = await complete(store, id, 'clave-uno-1234');
      const second = await complete(store, id, 'clave-dos-5678');
      expect(Object(second.body['order'])['id']).toBe(Object(first.body['order'])['id']);
      expect(await stockOf(store)).toBe(3);
      expect(await h.mongo.db.collection('orders').countDocuments({ tenantId: store.tenant.tenantId })).toBe(1);
    });

    it('completar a la vez crea un solo pedido y descuenta el inventario una vez', async () => {
      const store = await fresh({ stock: 5 });
      const { id } = await readyDraft(store, 2);
      const results = await Promise.all(Array.from({ length: 5 }, (_, index) => complete(store, id, `clave-conc-${index}-1234`)));
      expect(results.filter((result) => result.status === 200).length).toBeGreaterThan(0);
      expect(new Set(results.filter((result) => result.status === 200).map((result) => Object(result.body['order'])['id'])).size).toBe(1);
      expect(await h.mongo.db.collection('orders').countDocuments({ tenantId: store.tenant.tenantId })).toBe(1);
      expect(await stockOf(store)).toBe(3);
    });

    it('nunca vende de más: dos compradores por la última unidad, uno compra y el otro recibe out_of_stock', async () => {
      const store = await fresh({ stock: 1 });
      const a = await readyDraft(store);
      const b = await readyDraft(store);
      const results = await Promise.all([complete(store, a.id), complete(store, b.id)]);
      expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
      expect(results.find((result) => result.status === 409)?.body['code']).toBe('out_of_stock');
      expect(await stockOf(store)).toBe(0);
    });

    it('si el precio cambió desde que armó el carrito: 409 price_changed y no hay pedido', async () => {
      const store = await fresh({ priceCop: 100_000 });
      const { id } = await readyDraft(store);
      const updated = await productChange(store, (variant) => ({ ...variant, priceCop: 150_000 }));
      expect(updated.status).toBe(200);
      const blocked = await complete(store, id);
      expect([blocked.status, blocked.body['code']]).toEqual([409, 'price_changed']);
      expect(blocked.body['details']).toMatchObject({ oldPriceCop: 100_000, newPriceCop: 150_000 });
      expect(await h.mongo.db.collection('orders').countDocuments({ tenantId: store.tenant.tenantId })).toBe(0);
    });

    it('un producto que dejó de venderse: 409 product_unavailable', async () => {
      const store = await fresh();
      const { id } = await readyDraft(store);
      expect((await productChange(store, (variant) => variant, { status: 'draft' })).status).toBe(200);
      const blocked = await complete(store, id);
      expect([blocked.status, blocked.body['code']]).toEqual([409, 'product_unavailable']);
    });

    it('tras comprar el carrito queda vacío y el borrador ya no se puede cambiar', async () => {
      const store = await fresh({ stock: 5 });
      const { cartId, id } = await readyDraft(store);
      await complete(store, id);
      expect((await h.shop(store, 'GET', `/carts/${cartId}`)).body).toMatchObject({ lines: [], totalCop: 0 });
      expect((await h.shop(store, 'PATCH', `/checkouts/${id}`, { deliveryOptionId: store.deliveryOptionId })).status).toBe(404);
    });

    it('el comprador se vuelve contacto: el mismo teléfono en dos pedidos reutiliza el contacto', async () => {
      const store = await fresh({ stock: 5 });
      const first = await h.placeOrder(store);
      const second = await h.placeOrder(store);
      expect(first.orderId).not.toBe(second.orderId);
      expect(await h.mongo.db.collection('contacts').countDocuments({ tenantId: store.tenant.tenantId })).toBe(1);
      expect(first.orderNumber).not.toBe(second.orderNumber);
    });

    it('cada negocio numera sus pedidos desde PED-000001', async () => {
      const a = await fresh({ stock: 5 });
      const b = await fresh({ stock: 5 });
      expect((await h.placeOrder(a)).orderNumber).toBe('PED-000001');
      expect((await h.placeOrder(a)).orderNumber).toBe('PED-000002');
      expect((await h.placeOrder(b)).orderNumber).toBe('PED-000001');
    });
  });
});
