import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestStore } from '../../../testing/harness.js';

type Json = Record<string, unknown>;

describe('inventario: ni se pisa al editar ni queda retenido por pedidos sin pagar', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const newStore = async (stock: number): Promise<TestStore> => h.newStore(await h.newTenant(), { stock });
  const productOf = async (store: TestStore): Promise<Json> => (await h.api(store.tenant, 'owner', 'GET', `/catalog/products/${store.productId}`)).body;
  const stockOf = async (store: TestStore): Promise<number> => Number(Object(Object((await productOf(store))['variants'])[0])['quantity']);

  /** Guarda el producto como lo hace el panel: con la cantidad que mostraba el formulario al abrirlo. */
  const save = async (store: TestStore, change: { title: string; quantity: number; baseQuantity?: number }) => {
    const product = await productOf(store);
    return h.api(store.tenant, 'owner', 'PATCH', `/catalog/products/${store.productId}`, {
      title: change.title,
      slug: product['slug'],
      descriptionHtml: product['descriptionHtml'],
      status: product['status'],
      categoryId: null,
      collectionIds: [],
      tags: [],
      images: [],
      seoTitle: '',
      seoDescription: '',
      optionNames: [],
      trackInventory: true,
      variants: [
        {
          id: store.variantId,
          title: 'Único',
          sku: 'SKU-1',
          priceCop: store.priceCop,
          compareAtPriceCop: null,
          quantity: change.quantity,
          ...(change.baseQuantity === undefined ? {} : { baseQuantity: change.baseQuantity }),
          options: [],
        },
      ],
    });
  };

  it('guardar otro dato conserva las ventas ocurridas mientras se editaba', async () => {
    const store = await newStore(10);
    await h.placeOrder(store, { quantity: 3, phone: '+573001110001' });

    const saved = await save(store, { title: '$Título nuevo', quantity: 10, baseQuantity: 10 });

    expect(saved.status).toBe(200);
    expect(saved.body['title']).toBe('$Título nuevo');
    expect(Object(Object(saved.body['variants'])[0])['quantity']).toBe(7);
    expect(await stockOf(store)).toBe(7);
  });

  it('cambiar la cantidad partiendo de un dato viejo responde 409; con el dato vigente se aplica', async () => {
    const store = await newStore(10);
    await h.placeOrder(store, { quantity: 3, phone: '+573001110002' });

    const stale = await save(store, { title: 'Producto de prueba', quantity: 20, baseQuantity: 10 });
    expect(stale.status).toBe(409);
    expect(stale.body['code']).toBe('version_conflict');
    expect(await stockOf(store)).toBe(7);

    expect((await save(store, { title: 'Producto de prueba', quantity: 20, baseQuantity: 7 })).status).toBe(200);
    expect(await stockOf(store)).toBe(20);
  });

  it('sin `baseQuantity` la edición no toca el inventario', async () => {
    const store = await newStore(10);
    expect((await save(store, { title: 'Producto de prueba', quantity: 99 })).status).toBe(200);
    expect(await stockOf(store)).toBe(10);
  });

  it('un pedido sin pagar se cancela al vencer su plazo y devuelve el inventario; contra entrega no vence', async () => {
    const store = await newStore(10);
    const transfer = await h.placeOrder(store, { quantity: 4, paymentMethodKind: 'bank_transfer', phone: '+573001110003' });
    const onDelivery = await h.placeOrder(store, { quantity: 1, paymentMethodKind: 'cash_on_delivery', phone: '+573001110004' });
    const statusOf = async (id: string) => (await h.api(store.tenant, 'owner', 'GET', `/orders/${id}`)).body['orderStatus'];

    h.clock.advanceMinutes(71 * 60);
    expect((await h.runJob('orders-cancel-unpaid')).body['result']).toMatchObject({ cancelled: 0 });
    expect(await stockOf(store)).toBe(5);

    h.clock.advanceMinutes(2 * 60);
    expect((await h.runJob('orders-cancel-unpaid')).body['result']).toMatchObject({ cancelled: 1 });
    expect((await h.runJob('orders-cancel-unpaid')).body['result']).toMatchObject({ cancelled: 0 });

    expect(await statusOf(transfer.orderId)).toBe('cancelled');
    expect(await statusOf(onDelivery.orderId)).toBe('pending_confirmation');
    expect(await stockOf(store)).toBe(9);
  });

  it('un teléfono no puede acumular pedidos sin confirmar sin límite', async () => {
    const store = await newStore(20);
    for (let order = 0; order < 5; order += 1) await h.placeOrder(store, { phone: '+573001110005' });

    await expect(h.placeOrder(store, { phone: '+573001110005' })).rejects.toThrow(/too_many_pending_orders/);
    expect(await stockOf(store)).toBe(15);
  });
});
