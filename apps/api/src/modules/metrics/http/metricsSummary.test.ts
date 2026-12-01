import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestTenant } from '../../../testing/harness.js';
import { newId } from '../../../shared/ids.js';

type Json = Record<string, unknown>;
const DAY_MS = 86_400_000;

describe('métricas del panel', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const addConversation = async (tenant: TestTenant, createdAt: Date, replySeconds: number): Promise<void> => {
    const id = newId('cnv');
    await h.insertDoc('conversations', { _id: id, id, tenantId: tenant.tenantId, createdAt, lastMessageAt: createdAt, contactId: newId('con'), channel: 'webchat' });
    const message = (author: string, at: Date) => {
      const messageId = newId('msg');
      return h.insertDoc('messages', { _id: messageId, id: messageId, tenantId: tenant.tenantId, conversationId: id, author, createdAt: at });
    };
    await message('customer', createdAt);
    await message('bot', new Date(createdAt.getTime() + replySeconds * 1000));
  };

  it('suma ventas cerradas, ingresos, conversaciones y tiempo de respuesta del periodo y del anterior', async () => {
    const tenant = await h.newTenant();
    await h.seedOrder(tenant.tenantId, { totalCop: 100_000, paymentStatus: 'paid', orderStatus: 'confirmed' });
    await h.seedOrder(tenant.tenantId, { totalCop: 50_000, paymentStatus: 'pay_on_delivery', orderStatus: 'preparing' });
    // No cuentan: sin pagar y cancelado.
    await h.seedOrder(tenant.tenantId, { totalCop: 999_000, paymentStatus: 'pending' });
    await h.seedOrder(tenant.tenantId, { totalCop: 999_000, paymentStatus: 'paid', orderStatus: 'cancelled' });
    const now = h.clock.now();
    await addConversation(tenant, new Date(now.getTime() - 60_000), 30);
    await addConversation(tenant, new Date(now.getTime() - 9 * DAY_MS), 90);

    const response = await h.api(tenant, 'viewer', 'GET', '/metrics/summary');

    expect(response.status).toBe(200);
    const kpis = Object(response.body['kpis']);
    expect(kpis.closedSales).toMatchObject({ current: 2, previous: 0, changePercentage: 0 });
    expect(kpis.totalRevenueCop.current).toBe(150_000);
    expect(kpis.totalConversations).toMatchObject({ current: 1, previous: 1, changePercentage: 0 });
    expect(kpis.avgResponseTimeSeconds).toMatchObject({ current: 30, previous: 90 });
    const series = response.body['dailySeries'];
    expect(Array.isArray(series) ? series.length : 0).toBe(7);
  });

  it('cada negocio ve solo lo suyo y el rango se valida', async () => {
    const other = await h.newTenant();
    const response = await h.api(other, 'owner', 'GET', '/metrics/summary?range=30d');
    const series: Json[] = Array.isArray(response.body['dailySeries']) ? response.body['dailySeries'] : [];
    expect(series).toHaveLength(30);
    expect(series.every((day) => day['sales'] === 0 && day['conversations'] === 0)).toBe(true);
    expect((await h.api(other, 'owner', 'GET', '/metrics/summary?range=1y')).status).toBe(422);
  });
});
