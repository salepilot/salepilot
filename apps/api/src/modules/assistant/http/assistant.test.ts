import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { publishBot } from '../../../testing/botFixtures.js';
import { startHarness, type ApiResult, type Harness, type TestStore } from '../../../testing/harness.js';

type Json = Record<string, unknown>;

describe('asesor de la tienda y pipeline', { timeout: 240_000 }, () => {
  let h: Harness;
  let ipSeq = 0;
  beforeAll(async () => {
    h = await startHarness();
    h.setBotResponder(true);
  });
  afterAll(async () => {
    await h.stop();
  });

  const ip = (): string => `10.8.0.${++ipSeq}`;
  const newStore = async (): Promise<TestStore> => {
    const store = await h.newStore(await h.newTenant({ users: true }), { stock: 5 });
    await h.patchDoc('store_settings', store.tenant.tenantId, { 'assistant.enabled': true });
    await publishBot(h, store.tenant);
    expect((await h.api(store.tenant, 'owner', 'PUT', '/bot/status', { status: 'active' })).status).toBe(200);
    return store;
  };
  const say = (store: TestStore, body: Json, headers: Record<string, string> = {}): Promise<ApiResult> =>
    h.shop(store, 'POST', '/assistant/messages', body, headers, ip());
  const blocks = (response: ApiResult): Json[] =>
    response.raw
      .split('\n\n')
      .filter((event) => event.startsWith('data: {'))
      .map((event) => Object(JSON.parse(event.slice(6))));
  const cookieOf = (response: ApiResult): Record<string, string> => ({ cookie: String(response.headers['set-cookie']).split(';')[0] ?? '' });
  const conversationOf = (response: ApiResult): string => String(response.headers['x-conversation-id']);

  it('apagado responde como tienda no disponible', async () => {
    const store = await h.newStore(await h.newTenant(), { stock: 5 });
    expect((await say(store, { text: 'Hola' })).status).toBe(404);
  });

  it('responde en la misma petición, aparece en la bandeja y solo continúa quien tiene la sesión', async () => {
    const store = await newStore();
    const first = await say(store, { text: '¿Qué precio tiene el producto?' });
    expect(first.status).toBe(200);
    expect(first.headers['content-type']).toContain('text/event-stream');
    expect(first.raw).toContain('data: [DONE]');
    expect(blocks(first)[0]?.['type']).toBe('AssistantTextBlock');
    const id = conversationOf(first);

    const inbox = await h.api(store.tenant, 'owner', 'GET', `/conversations/${id}`);
    expect(inbox.body).toMatchObject({ channel: 'store_assistant', contactName: 'Visitante de la tienda' });

    const followUp = await say(store, { text: 'Gracias', conversationId: id }, cookieOf(first));
    expect(conversationOf(followUp)).toBe(id);
    const intruder = await say(store, { text: 'Hola', conversationId: id });
    expect(conversationOf(intruder)).not.toBe(id);
  });

  it('pedir una persona deja la conversación en la cola del equipo', async () => {
    const store = await newStore();
    const first = await say(store, { text: 'Hola' });
    const id = conversationOf(first);

    const without = await h.shop(store, 'POST', '/assistant/handoff', { conversationId: id }, {}, ip());
    expect(without.status).toBe(404);
    const handed = await h.shop(store, 'POST', '/assistant/handoff', { conversationId: id, reason: 'Quiero comprar al por mayor' }, cookieOf(first), ip());
    expect(handed.body).toEqual({ status: 'waiting_agent' });

    const waiting = await say(store, { text: '¿Siguen ahí?', conversationId: id }, cookieOf(first));
    expect(blocks(waiting).some((block) => block['type'] === 'AssistantHandoffNoticeBlock')).toBe(true);
  });

  it('el flujo en vivo exige el token de la conversación', async () => {
    const store = await newStore();
    const first = await say(store, { text: 'Hola' });
    const response = await h.shop(store, 'GET', `/assistant/conversations/${conversationOf(first)}/events?conversationToken=cvt_otro`);
    expect(response.status).toBe(404);
  });

  describe('flujo en vivo detrás de un proxy con límite de duración', () => {
    let short: Harness;
    beforeAll(async () => {
      short = await startHarness({ assistantStreamSeconds: 10 });
      short.setBotResponder(true);
    });
    afterAll(async () => {
      await short.stop();
    });

    it('cierra limpio al llegar a su vida máxima y reabre con Last-Event-ID sin repetir lo ya entregado', async () => {
      const store = await short.newStore(await short.newTenant({ users: true }), { stock: 5 });
      await short.patchDoc('store_settings', store.tenant.tenantId, { 'assistant.enabled': true });
      await publishBot(short, store.tenant);
      expect((await short.api(store.tenant, 'owner', 'PUT', '/bot/status', { status: 'active' })).status).toBe(200);
      const send = (body: Json, headers: Record<string, string> = {}): Promise<ApiResult> => short.shop(store, 'POST', '/assistant/messages', body, headers);

      const first = await send({ text: '¿Qué precio tiene el producto?' });
      const id = conversationOf(first);
      const token = String(first.headers['x-conversation-token']);
      const firstIds = String(first.headers['x-reply-ids']).split(',').filter((value) => value !== '');
      expect(firstIds.length).toBeGreaterThan(0);
      const second = await send({ text: '¿Y el envío?', conversationId: id }, cookieOf(first));
      const secondIds = String(second.headers['x-reply-ids']).split(',').filter((value) => value !== '');
      expect(secondIds.length).toBeGreaterThan(0);

      const started = Date.now();
      const resumed = await short.shop(store, 'GET', `/assistant/conversations/${id}/events?conversationToken=${token}`, undefined, { 'last-event-id': firstIds[firstIds.length - 1] ?? '' });
      // Responde (cierre limpio del servidor) en vez de esperar los 15 minutos fijos de antes.
      expect(Date.now() - started).toBeLessThan(20_000);
      expect(resumed.status).toBe(200);
      expect(resumed.raw).toContain(`id: ${secondIds[0] ?? ''}`);
      for (const delivered of firstIds) expect(resumed.raw).not.toContain(`id: ${delivered}`);
    });
  });

  it('cada conversación es una oportunidad: gana con un pedido pagado y se puede marcar como perdida', async () => {
    const store = await newStore();
    const id = conversationOf(await say(store, { text: '¿Cuánto cuesta el envío a Cali?' }));

    const listed = await h.api(store.tenant, 'viewer', 'GET', '/crm/opportunities?intent=shipping');
    expect(listed.body).toMatchObject({ items: [{ conversationId: id, intent: 'shipping', status: 'active' }], nextCursor: null });
    const opportunityId = `opp_${id}`;

    expect((await h.api(store.tenant, 'viewer', 'PUT', `/crm/opportunities/${opportunityId}/status`, { status: 'lost' })).status).toBe(403);
    const lost = await h.api(store.tenant, 'agent', 'PUT', `/crm/opportunities/${opportunityId}/status`, { status: 'lost' });
    expect(lost.body).toMatchObject({ status: 'lost', nextAction: 'none' });

    const order = await h.seedOrder(store.tenant.tenantId, { paymentStatus: 'paid', orderStatus: 'confirmed', contactId: `visitor_${id}` });
    await h.patchDoc('orders', order.id, { conversationId: id });
    const won = await h.api(store.tenant, 'owner', 'GET', `/crm/opportunities/${opportunityId}`);
    expect(won.body['status']).toBe('won');
    const locked = await h.api(store.tenant, 'agent', 'PUT', `/crm/opportunities/${opportunityId}/status`, { status: 'lost' });
    expect(locked.status).toBe(409);

    const other = await h.newTenant();
    expect((await h.api(other, 'owner', 'GET', `/crm/opportunities/${opportunityId}`)).status).toBe(404);
  });
});
