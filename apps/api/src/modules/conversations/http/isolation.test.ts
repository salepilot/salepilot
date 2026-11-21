import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type Role, type TestTenant } from '../../../testing/harness.js';
import { findOrCreateContact } from '../../contacts/application/useCases.js';
import { createMongoContactStore } from '../../contacts/infrastructure/mongoContactStore.js';
import { receiveInbound, type ConversationDeps } from '../application/useCases.js';
import { createEventBus } from '../infrastructure/eventBus.js';
import { createMongoConversationStore } from '../infrastructure/mongoConversationStore.js';

describe('conversaciones: aislamiento, permisos por rol y plan (API completa)', { timeout: 240_000 }, () => {
  let h: Harness;
  let deps: ConversationDeps;

  beforeAll(async () => {
    h = await startHarness();
    const contactStore = createMongoContactStore(h.mongo.db);
    deps = {
      store: createMongoConversationStore(h.mongo.db),
      team: { canHandle: async () => true },
      contacts: {
        findOrCreate: (tenantId, input) =>
          findOrCreateContact({ contacts: contactStore, clock: h.clock }, tenantId, { fullName: input.fullName, phone: input.phone, email: null, channel: input.channel === 'store_assistant' ? 'webchat' : input.channel }),
      },
      bot: { isActive: async () => false },
      media: {
        put: async () => 'k',
        remove: async () => undefined,
        readUrl: async (key) => `https://files.test/${key}`,
      },
      sender: { send: async () => ({ status: 'sent', providerMessageId: null }) },
      events: createEventBus(),
      gate: { requireWritable: async () => undefined },
      clock: h.clock,
    };
  });
  afterAll(async () => {
    await h.stop();
  });

  let seq = 0;
  const people = () => h.newTenant({ users: true });
  const conversation = async (t: TestTenant): Promise<string> => {
    seq += 1;
    const result = await receiveInbound(deps, t.tenantId, {
      channel: 'webchat',
      phone: `+57312${String(2000000 + seq)}`,
      name: `Cliente ${seq}`,
      providerMessageId: `wamid.iso.${t.tenantId}.${seq}`,
      text: 'Hola, necesito ayuda',
      receivedAt: h.clock.now(),
    });
    return String(result.conversationId);
  };
  const act = (t: TestTenant, role: Role, id: string, action: string, body?: unknown) => h.api(t, role, 'POST', `/conversations/${id}/${action}`, body);
  const detail = async (t: TestTenant, id: string) => (await h.api(t, 'owner', 'GET', `/conversations/${id}`)).body;

  describe('aislamiento entre negocios', () => {
    it('B no responde, libera, cierra ni asigna la conversación de A (404) y A la ve intacta', async () => {
      const a = await people();
      const b = await people();
      const id = await conversation(a);
      expect((await act(b, 'owner', id, 'messages', { text: 'intruso' })).status).toBe(404);
      expect((await act(b, 'owner', id, 'release')).status).toBe(404);
      expect((await act(b, 'owner', id, 'close')).status).toBe(404);
      expect((await h.api(b, 'owner', 'PATCH', `/conversations/${id}/assignment`, { assigneeId: b.userIds.agent })).status).toBe(404);
      const own = await detail(a, id);
      expect(own['status']).not.toBe('closed');
      expect(own['unreadCount']).toBe(1);
      const messages = await h.api(a, 'owner', 'GET', `/conversations/${id}/messages`);
      expect(Array.isArray(messages.body['items']) ? messages.body['items'] : []).toHaveLength(1);
    });

    it('A no puede asignar su conversación a una persona de B', async () => {
      const a = await people();
      const b = await people();
      const id = await conversation(a);
      const response = await h.api(a, 'owner', 'PATCH', `/conversations/${id}/assignment`, { assigneeId: b.userIds.agent });
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
      expect((await detail(a, id))['assigneeId'] ?? null).toBeNull();
    });

    it('el listado de B no incluye las de A con búsqueda por nombre ni filtros', async () => {
      const a = await people();
      const b = await people();
      const id = await conversation(a);
      await conversation(b);
      for (const query of ['', '?status=open', '?q=Cliente', '?unanswered=true']) {
        const response = await h.api(b, 'owner', 'GET', `/conversations${query}`);
        const found = (Array.isArray(response.body['items']) ? response.body['items'] : []).map((item) => Object(item)['id']);
        expect(found, query).not.toContain(id);
      }
    });

    it('sin sesión no se escribe ni se atiende (401)', async () => {
      const a = await people();
      const id = await conversation(a);
      expect((await h.call('POST', `/conversations/${id}/take`)).status).toBe(401);
      expect((await h.call('POST', `/conversations/${id}/messages`, { text: 'hola' })).status).toBe(401);
    });
  });

  describe('permisos por rol', () => {
    it('los cuatro roles leen la conversación y sus mensajes', async () => {
      const t = await people();
      const id = await conversation(t);
      for (const role of ['owner', 'admin', 'agent', 'viewer'] as const) {
        expect((await h.api(t, role, 'GET', `/conversations/${id}`)).status, role).toBe(200);
        expect((await h.api(t, role, 'GET', `/conversations/${id}/messages`)).status, role).toBe(200);
      }
    });

    it('agent no asigna a otras personas (403) y el intento no cambia al responsable', async () => {
      const t = await people();
      const id = await conversation(t);
      const response = await h.api(t, 'agent', 'PATCH', `/conversations/${id}/assignment`, { assigneeId: t.userIds.admin });
      expect(response.status).toBe(403);
      expect((await detail(t, id))['assigneeId'] ?? null).toBeNull();
    });
  });

  describe('plan vigente', () => {
    it('asignar y liberar piden plan (402 trial_expired) solo en el negocio vencido', async () => {
      const a = await people();
      const b = await people();
      const idA = await conversation(a);
      const idB = await conversation(b);
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: a.tenantId }, { $set: { status: 'canceled' } });
      for (const response of [
        await h.api(a, 'owner', 'PATCH', `/conversations/${idA}/assignment`, { assigneeId: a.userIds.agent }),
        await act(a, 'owner', idA, 'release'),
      ]) {
        expect([response.status, response.body['code']]).toEqual([402, 'trial_expired']);
      }
      expect((await act(b, 'agent', idB, 'take')).status).toBe(200);
      expect((await h.api(a, 'viewer', 'GET', `/conversations/${idA}`)).status).toBe(200);
    });
  });

  describe('idempotencia', () => {
    it('cerrar a la vez: una da 200 y la otra 409; tomar de nuevo con quien la tiene no cambia nada', async () => {
      const t = await people();
      const id = await conversation(t);
      const first = await act(t, 'agent', id, 'take');
      const again = await act(t, 'agent', id, 'take');
      expect([first.status, again.status]).toEqual([200, 200]);
      expect(again.body['assigneeId']).toBe(first.body['assigneeId']);
      const results = await Promise.all([act(t, 'owner', id, 'close'), act(t, 'owner', id, 'close')]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    });
  });
});
