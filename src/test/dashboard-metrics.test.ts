import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/mocks/db';
import { buildMetricsSummary, dayKey, isClosedSale } from '@/mocks/metrics';

type Summary = ReturnType<typeof buildMetricsSummary>;

const fetchSummary = async (range?: string): Promise<Summary> => {
  const res = await fetch(`/api/v1/metrics/summary${range ? `?range=${range}` : ''}`);
  return (await res.json()) as Summary;
};

const DAY_MS = 86400000;
const JSON_HEADERS = { 'content-type': 'application/json' };
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

describe('El dashboard sale de los pedidos y conversaciones reales (mock)', () => {
  beforeEach(() => db.reset());

  it('las ventas y los ingresos del periodo son los de los pedidos pagados y no cancelados', async () => {
    for (const [range, days] of [['7d', 7], ['30d', 30], ['90d', 90]] as const) {
      const start = dayKey(Date.now() - (days - 1) * DAY_MS);
      const expected = db.orders.filter((order) => isClosedSale(order) && dayKey(order.createdAt) >= start);
      const summary = await fetchSummary(range);
      expect(summary.kpis.closedSales.current, range).toBe(expected.length);
      expect(summary.kpis.totalRevenueCop.current, range).toBe(sum(expected.map((order) => order.totalCop)));
    }
  });

  it('no cuenta pedidos pendientes, cancelados ni devueltos', async () => {
    const closed = db.orders.filter(isClosedSale).length;
    expect(closed).toBeLessThan(db.orders.length);
    expect(db.orders.some((order) => order.orderStatus === 'cancelled')).toBe(true);
    const summary = await fetchSummary('90d');
    expect(summary.kpis.closedSales.current).toBe(closed);
  });

  it('la serie diaria suma lo mismo que los totales y trae un día por cada día del rango', async () => {
    const summary = await fetchSummary('30d');
    const dates = summary.dailySeries.map((day) => day.date);
    expect(dates).toHaveLength(30);
    expect(new Set(dates).size).toBe(30);
    expect(dates).toEqual([...dates].sort());
    expect(sum(summary.dailySeries.map((day) => day.sales))).toBe(summary.kpis.closedSales.current);
    expect(sum(summary.dailySeries.map((day) => day.revenueCop))).toBe(summary.kpis.totalRevenueCop.current);
    expect(sum(summary.dailySeries.map((day) => day.conversations))).toBe(summary.kpis.totalConversations.current);
  });

  it('el periodo anterior usa los días previos y la variación sale de la diferencia', async () => {
    const { current, previous, changePercentage } = (await fetchSummary('7d')).kpis.closedSales;
    expect(previous).toBeGreaterThan(0);
    expect(changePercentage).toBe(Math.round(((current - previous) / previous) * 1000) / 10);
  });

  it('sin parámetro usa 7 días', async () => {
    expect((await fetchSummary()).dailySeries).toHaveLength(7);
  });

  it('una compra hecha en la tienda sube las ventas y los ingresos al instante', async () => {
    const before = await fetchSummary('7d');
    const product = db.products.find((candidate) => candidate.slug === 'torre-aros-arcoiris');
    const cart = (await (await fetch('/api/v1/store/carts', { method: 'POST', headers: JSON_HEADERS, body: '{}' })).json()) as { id: string };
    await fetch(`/api/v1/store/carts/${cart.id}/items`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ productId: product?.id, variantId: product?.variants[0]?.id, quantity: 1 }),
    });
    const checkout = (await (await fetch('/api/v1/store/checkouts', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ cartId: cart.id }) })).json()) as { id: string };
    await fetch(`/api/v1/store/checkouts/${checkout.id}`, {
      method: 'PATCH',
      headers: JSON_HEADERS,
      body: JSON.stringify({
        contact: { fullName: 'Compradora Nueva', phone: '+573109998877' },
        shippingAddress: { addressLine: 'Calle 1 # 2-3', city: 'Medellín', department: 'Antioquia' },
        deliveryOptionId: 'del_standard',
        paymentMethodKind: 'cash_on_delivery',
        acceptTerms: true,
        acceptDataProcessing: true,
      }),
    });
    const done = await fetch(`/api/v1/store/checkouts/${checkout.id}/complete`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, 'Idempotency-Key': 'dash-1' },
      body: '{}',
    });
    const order = ((await done.json()) as { order: { totalCop: number } }).order;

    const after = await fetchSummary('7d');
    expect(after.kpis.closedSales.current).toBe(before.kpis.closedSales.current + 1);
    expect(after.kpis.totalRevenueCop.current).toBe(before.kpis.totalRevenueCop.current + order.totalCop);
    expect(after.dailySeries.at(-1)?.sales).toBe((before.dailySeries.at(-1)?.sales ?? 0) + 1);
  });

  it('cancelar un pedido desde el panel baja las ventas', async () => {
    const before = await fetchSummary('7d');
    const start = before.dailySeries[0]?.date ?? '';
    const target = db.orders.find((order) => isClosedSale(order) && dayKey(order.createdAt) >= start);
    expect(target).toBeDefined();
    db.orders = db.orders.map((order) => (order.id === target?.id ? { ...order, orderStatus: 'cancelled', paymentStatus: 'refunded' } : order));
    const after = await fetchSummary('7d');
    expect(after.kpis.closedSales.current).toBe(before.kpis.closedSales.current - 1);
    expect(after.kpis.totalRevenueCop.current).toBe(before.kpis.totalRevenueCop.current - (target?.totalCop ?? 0));
  });

  it('el tiempo de respuesta sale de los mensajes: segundos entre el mensaje del cliente y la respuesta', () => {
    const summary = buildMetricsSummary({
      orders: [],
      conversations: [],
      range: '7d',
      messages: {
        conv_a: [
          { id: 'm1', conversationId: 'conv_a', direction: 'inbound', author: 'customer', type: 'text', content: 'hola', deliveryStatus: null, createdAt: new Date().toISOString() },
          { id: 'm2', conversationId: 'conv_a', direction: 'outbound', author: 'bot', type: 'text', content: 'hola', deliveryStatus: 'read', createdAt: new Date(Date.now() + 30000).toISOString() },
        ],
      },
    });
    expect(summary.kpis.avgResponseTimeSeconds.current).toBe(30);
  });
});
