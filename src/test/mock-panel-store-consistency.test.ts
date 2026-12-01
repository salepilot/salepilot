import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/mocks/db';
import { contactsFixture } from '@/mocks/fixtures/contacts';
import { ordersFixture } from '@/mocks/fixtures/orders';
import { productsFixture } from '@/mocks/fixtures/products';

const JSON_HEADERS = { 'content-type': 'application/json' };

const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(`/api/v1${path}`, {
    method,
    headers: { ...JSON_HEADERS, ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Record<string, unknown> };
};

interface PanelProduct { id: string; variants: { id: string; quantity: number }[] }
interface OrderView { id: string; orderNumber: string; contactId: string; totalCop: number; items: { id: string; quantity: number }[] }
interface ContactView { id: string; fullName: string; phone: string; totalOrdersCount: number; totalSpentCop: number }

/** Compra completa en la tienda por la API pública. */
const buy = async (slug: string, quantity: number, contact: { fullName: string; phone: string; email?: string }, key: string, between?: () => Promise<void>) => {
  const product = db.products.find((candidate) => candidate.slug === slug);
  const variantId = product?.variants[0]?.id;
  const cart = (await call('POST', '/store/carts', {})).body as { id: string };
  await call('POST', `/store/carts/${cart.id}/items`, { productId: product?.id, variantId, quantity });
  const checkout = (await call('POST', '/store/checkouts', { cartId: cart.id })).body as { id: string };
  await call('PATCH', `/store/checkouts/${checkout.id}`, {
    contact,
    shippingAddress: { addressLine: 'Calle 1 # 2-3', city: 'Medellín', department: 'Antioquia' },
    deliveryOptionId: 'del_standard',
    paymentMethodKind: 'cash_on_delivery',
    acceptTerms: true,
    acceptDataProcessing: true,
  });
  if (between) await between();
  const done = await call('POST', `/store/checkouts/${checkout.id}/complete`, {}, { 'Idempotency-Key': key });
  return { cart, product, done };
};

const panelStock = async (productId: string): Promise<number> => {
  const list = (await call('GET', '/catalog/products?limit=100')).body as unknown as { items: PanelProduct[] };
  return list.items.find((product) => product.id === productId)?.variants.reduce((total, variant) => total + variant.quantity, 0) ?? -1;
};

const NEW_CUSTOMER = { fullName: 'Compradora Nueva', phone: '+573109998877', email: 'nueva@ejemplo.co' };

describe('Panel y tienda comparten los mismos datos (mock)', () => {
  beforeEach(() => db.reset());

  it('1. una compra en la tienda aparece de inmediato en los pedidos del panel', async () => {
    const before = ((await call('GET', '/orders?limit=100')).body as unknown as { items: OrderView[] }).items.length;
    const { done } = await buy('torre-aros-arcoiris', 2, NEW_CUSTOMER, 'k-1');
    expect(done.status).toBe(200);
    const order = (done.body as { order: OrderView }).order;

    const panel = ((await call('GET', '/orders?limit=100')).body as unknown as { items: OrderView[] }).items;
    expect(panel.length).toBe(before + 1);
    expect(panel[0]?.orderNumber).toBe(order.orderNumber);
    expect(panel[0]?.items[0]).toMatchObject({ id: 'prod_1001', quantity: 2 });
    // Como en la API: la tienda solo muestra el pedido tras canjear el token que devolvió la compra.
    expect((await call('GET', `/store/orders/${order.id}`)).status).toBe(401);
    const { orderAccessToken } = done.body as { orderAccessToken: string };
    expect((await call('POST', `/store/orders/${order.id}/access-sessions`, { orderAccessToken })).status).toBe(200);
    expect((await call('GET', `/store/orders/${order.id}`)).status).toBe(200);
    expect((await call('GET', `/orders/${order.id}`)).status).toBe(200);
  });

  it('2. la compra descuenta el inventario y vacía el carrito', async () => {
    const before = await panelStock('prod_1001');
    const { cart } = await buy('torre-aros-arcoiris', 2, NEW_CUSTOMER, 'k-2');
    expect(await panelStock('prod_1001')).toBe(before - 2);
    expect(db.products.find((product) => product.id === 'prod_1001')?.stock).toBe(before - 2);
    expect(db.carts.get(cart.id)?.lines).toEqual([]);
  });

  it('2b. si el inventario bajó después de armar el carrito, el pago se rechaza con 409 y no se crea pedido', async () => {
    const ordersBefore = db.orders.length;
    const { done } = await buy('torre-aros-arcoiris', 2, NEW_CUSTOMER, 'k-3', async () => {
      const stock = await panelStock('prod_1001');
      await call('POST', '/catalog/products/prod_1001/inventory-adjustments', { variantId: 'prod_1001_v1', delta: -(stock - 1), reason: 'correction' });
    });
    expect(done.status).toBe(409);
    expect(done.body.code).toBe('stock_exhausted');
    expect(db.orders.length).toBe(ordersBefore);
    expect(await panelStock('prod_1001')).toBe(1);
  });

  it('2c. reiniciar los mocks restaura inventario y pedidos (los fixtures no se mutan)', async () => {
    const stockInFixture = productsFixture.find((product) => product.id === 'prod_1001')?.stock;
    await buy('torre-aros-arcoiris', 2, NEW_CUSTOMER, 'k-4');
    db.reset();
    expect(db.products.find((product) => product.id === 'prod_1001')?.stock).toBe(stockInFixture);
    expect(db.orders.length).toBe(ordersFixture.length);
    expect(productsFixture.find((product) => product.id === 'prod_1001')?.stock).toBe(stockInFixture);
  });

  it('3. el comprador nuevo queda como contacto del panel y el pedido lo enlaza', async () => {
    const { done } = await buy('torre-aros-arcoiris', 1, NEW_CUSTOMER, 'k-5');
    const order = (done.body as { order: OrderView }).order;
    const contact = (await call('GET', `/contacts/${order.contactId}`)).body as unknown as ContactView;
    expect(contact).toMatchObject({ fullName: 'Compradora Nueva', phone: '+573109998877', totalOrdersCount: 1, totalSpentCop: order.totalCop });
  });

  it('3b. quien ya es contacto (mismo teléfono) suma la compra a su ficha en vez de duplicarse', async () => {
    const existing = contactsFixture[3];
    expect(existing).toBeDefined();
    const contactsBefore = db.contacts.length;
    const { done } = await buy('torre-aros-arcoiris', 1, { fullName: existing?.fullName ?? '', phone: existing?.phone ?? '' }, 'k-6');
    const order = (done.body as { order: OrderView }).order;
    expect(order.contactId).toBe(existing?.id);
    expect(db.contacts.length).toBe(contactsBefore);
    const after = (await call('GET', `/contacts/${existing?.id}`)).body as unknown as ContactView;
    expect(after.totalOrdersCount).toBe((existing?.totalOrdersCount ?? 0) + 1);
    expect(after.totalSpentCop).toBe((existing?.totalSpentCop ?? 0) + order.totalCop);
  });

  it('4. cada pedido del panel apunta a un contacto que existe, con su mismo nombre y teléfono', () => {
    for (const order of ordersFixture) {
      const contact = contactsFixture.find((candidate) => candidate.id === order.contactId);
      expect(contact, `pedido ${order.orderNumber}`).toBeDefined();
      expect(contact?.fullName).toBe(order.contactName);
      expect(contact?.phone).toBe(order.contactPhone);
    }
  });

  it('4b. los totales de cada contacto salen de sus pedidos (sin los cancelados)', () => {
    for (const contact of contactsFixture) {
      const own = ordersFixture.filter((order) => order.contactId === contact.id && order.orderStatus !== 'cancelled');
      expect(contact.totalOrdersCount).toBe(own.length);
      expect(contact.totalSpentCop).toBe(own.reduce((total, order) => total + order.totalCop, 0));
    }
  });

  it('6. el conteo por categoría de la tienda sigue lo que activa el panel', async () => {
    const countOf = async (slug: string) =>
      ((await call('GET', '/store/categories')).body as unknown as { items: { slug: string; count: number }[] }).items.find((category) => category.slug === slug)?.count;
    const before = await countOf('arte-y-manualidades');
    const draft = db.products.find((product) => product.slug === 'borrador-set-pintura-dedos');
    expect(draft?.status).toBe('draft');

    expect((await call('POST', '/catalog/products/bulk', { productIds: [draft?.id], action: 'activate' })).status).toBe(200);
    expect(await countOf('arte-y-manualidades')).toBe((before ?? 0) + 1);

    expect((await call('POST', '/catalog/products/bulk', { productIds: [draft?.id], action: 'archive' })).status).toBe(200);
    expect(await countOf('arte-y-manualidades')).toBe(before);
  });
});
