import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type ApiResult, type Harness, type Role, type TestTenant } from '../../../testing/harness.js';
import { newId } from '../../../shared/ids.js';
import { findOrCreateContact } from '../../contacts/application/useCases.js';
import { createMongoContactStore } from '../../contacts/infrastructure/mongoContactStore.js';
import { receiveInbound, sendMessage, type Actor, type ConversationDeps, type InboundInput } from '../application/useCases.js';
import { createEventBus } from '../infrastructure/eventBus.js';
import { createMongoConversationStore } from '../infrastructure/mongoConversationStore.js';

type Json = Record<string, unknown>;

describe('conversaciones, mensajes y avisos en tiempo real (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  let deps: ConversationDeps;
  let failingDeps: ConversationDeps;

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
        put: async (tenantId, extension, contentType, bytes) => {
          const key = `${tenantId}/media/${newId('att')}.${extension}`;
          await h.files.put(key, bytes, contentType);
          return key;
        },
        remove: (key) => h.files.remove(key),
        readUrl: async (key) => `https://files.test/${key}?firma=1`,
      },
      sender: { send: async (conversation) => ({ status: conversation.channel === 'webchat' ? 'sent' : 'pending', providerMessageId: null }) },
      events: createEventBus(),
      gate: { requireWritable: async () => undefined },
      clock: h.clock,
    };
    failingDeps = { ...deps, sender: { send: async () => Promise.reject(new Error('el canal no responde')) } };
  });
  afterAll(async () => {
    await h.stop();
  });

  let seq = 0;
  const people = () => h.newTenant({ users: true });
  const inbound = (t: TestTenant, change: Partial<InboundInput> = {}) => {
    seq += 1;
    return receiveInbound(deps, t.tenantId, {
      channel: 'webchat',
      phone: `+57310${String(1000000 + seq)}`,
      name: `Cliente ${seq}`,
      providerMessageId: `wamid.${t.tenantId}.${seq}`,
      text: `Hola, quiero información ${seq}`,
      receivedAt: h.clock.now(),
      ...change,
    });
  };
  const conversation = async (t: TestTenant, change: Partial<InboundInput> = {}): Promise<string> => String((await inbound(t, change)).conversationId);
  const view = (t: TestTenant, id: string, role: Role = 'owner') => h.api(t, role, 'GET', `/conversations/${id}`);
  const act = (t: TestTenant, role: Role, id: string, action: string, body?: unknown) => h.api(t, role, 'POST', `/conversations/${id}/${action}`, body);
  const items = (response: ApiResult): Json[] => (Array.isArray(response.body['items']) ? response.body['items'].map((item) => Object(item)) : []);
  const conflict = (response: ApiResult): [number, unknown] => [response.status, response.body['code']];
  const actorOf = (t: TestTenant, role: Role = 'agent'): Actor => ({ tenantId: t.tenantId, userId: t.userIds[role], role });

  describe('mensajes entrantes', () => {
    it('crea contacto, conversación y mensaje: espera a una persona, con no leído y límite de respuesta de 15 minutos', async () => {
      const t = await people();
      const id = await conversation(t, { name: 'Ana María Gómez', phone: '+573001112233', text: 'Hola, ¿tienen talla M?' });
      const shown = await view(t, id);
      expect(shown.status).toBe(200);
      expect(shown.body).toMatchObject({
        contactName: 'Ana María Gómez', contactPhone: '+573001112233', channel: 'webchat', status: 'waiting_agent', assigneeId: null, unreadCount: 1,
        lastMessagePreview: 'Hola, ¿tienen talla M?', lastMessageDirection: 'inbound', handoffDeferred: false, callbackAvailable: false, tags: [],
      });
      expect(new Date(String(shown.body['responseDueAt'])).getTime() - h.clock.now().getTime()).toBe(15 * 60_000);
      const messages = await h.api(t, 'owner', 'GET', `/conversations/${id}/messages`);
      expect(items(messages)).toEqual([expect.objectContaining({ direction: 'inbound', author: 'customer', type: 'text', content: 'Hola, ¿tienen talla M?', deliveryStatus: null })]);
      expect(await h.mongo.db.collection('contacts').countDocuments({ tenantId: t.tenantId, phone: '+573001112233' })).toBe(1);
    });

    it('el mismo contacto y canal sigue la misma conversación; otro canal abre otra', async () => {
      const t = await people();
      const first = await conversation(t, { phone: '+573004445566', providerMessageId: 'a-1' });
      const second = await conversation(t, { phone: '+573004445566', providerMessageId: 'a-2' });
      const other = await conversation(t, { phone: '+573004445566', providerMessageId: 'a-3', channel: 'whatsapp' });
      expect(second).toBe(first);
      expect(other).not.toBe(first);
      expect((await view(t, first)).body['unreadCount']).toBe(2);
    });

    it('un reintento del proveedor (mismo id de mensaje) no duplica el mensaje ni el no leído', async () => {
      const t = await people();
      const first = await inbound(t, { providerMessageId: 'reintento-1' });
      const again = await inbound(t, { providerMessageId: 'reintento-1' });
      expect(first.duplicate).toBe(false);
      expect(again).toEqual({ conversationId: null, messageId: null, duplicate: true });
      const id = String(first.conversationId);
      expect(items(await h.api(t, 'owner', 'GET', `/conversations/${id}/messages`))).toHaveLength(1);
      expect((await view(t, id)).body['unreadCount']).toBe(1);
    });

    it('con la conversación cerrada, un mensaje nuevo abre otra y conserva el historial', async () => {
      const t = await people();
      const closedId = await conversation(t, { phone: '+573007778899' });
      expect((await act(t, 'owner', closedId, 'close')).status).toBe(200);
      const reopened = await conversation(t, { phone: '+573007778899' });
      expect(reopened).not.toBe(closedId);
      expect((await view(t, closedId)).body['status']).toBe('closed');
      expect((await view(t, reopened)).body['status']).toBe('waiting_agent');
    });

    it('WhatsApp abre la ventana de 24 horas desde el último mensaje del cliente; los demás canales no', async () => {
      const t = await people();
      const whatsapp = await conversation(t, { channel: 'whatsapp' });
      const webchat = await conversation(t);
      const ends = new Date(String((await view(t, whatsapp)).body['whatsappWindowEndsAt'])).getTime();
      expect(ends - h.clock.now().getTime()).toBe(24 * 3_600_000);
      expect((await view(t, webchat)).body['whatsappWindowEndsAt']).toBeNull();
    });

    it('con el bot activo la conversación nace con el bot y sin respuesta pendiente de una persona', async () => {
      const t = await people();
      const withBot: ConversationDeps = { ...deps, bot: { isActive: async () => true } };
      seq += 1;
      const result = await receiveInbound(withBot, t.tenantId, { channel: 'webchat', phone: '+573009990000', name: 'Con bot', providerMessageId: `bot-${seq}`, text: 'Hola', receivedAt: h.clock.now() });
      const shown = await view(t, String(result.conversationId));
      expect(shown.body).toMatchObject({ status: 'bot_active', responseDueAt: null });
    });
  });

  describe('lectura y filtros', () => {
    it('lista con estado, asignación, sin responder y búsqueda sin tildes por nombre o teléfono', async () => {
      const t = await people();
      const ana = await conversation(t, { name: 'Ángela Pérez', phone: '+573101010101' });
      const luis = await conversation(t, { name: 'Luis Gómez', phone: '+573202020202' });
      await act(t, 'agent', luis, 'take');
      await act(t, 'agent', luis, 'messages', { text: 'Hola Luis' });
      const list = (query: string) => h.api(t, 'viewer', 'GET', `/conversations${query}`);

      expect(items(await list('')).map((item) => item['id']).sort()).toEqual([ana, luis].sort());
      expect(items(await list('?status=waiting_agent')).map((item) => item['id'])).toEqual([ana]);
      expect(items(await list('?status=agent_active')).map((item) => item['id'])).toEqual([luis]);
      expect(items(await list('?assignee=unassigned')).map((item) => item['id'])).toEqual([ana]);
      expect(items(await list(`?assignee=${t.userIds.agent}`)).map((item) => item['id'])).toEqual([luis]);
      expect(items(await list('?unreplied=true')).map((item) => item['id'])).toEqual([ana]);
      expect(items(await list('?q=angela')).map((item) => item['id'])).toEqual([ana]);
      expect(items(await list('?q=GOMEZ')).map((item) => item['id'])).toEqual([luis]);
      expect(items(await list('?q=2020')).map((item) => item['id'])).toEqual([luis]);
      expect(items(await list('?q=nadie')).map((item) => item['id'])).toEqual([]);
      const anaContact = String((await view(t, ana)).body['contactId']);
      expect(items(await list(`?contactId=${anaContact}`)).map((item) => item['id'])).toEqual([ana]);
      expect(items(await list(`?contactId=${anaContact}&status=agent_active`))).toEqual([]);
      expect(items(await list('?contactId=con_inexistente'))).toEqual([]);
      const mine = await h.api(t, 'agent', 'GET', '/conversations?assignee=me');
      expect(items(mine).map((item) => item['id'])).toEqual([luis]);
    });

    it('pagina por cursor sin repetir ni saltarse conversaciones, de la más nueva a la más vieja o al revés', async () => {
      const t = await people();
      const ids: string[] = [];
      for (let i = 0; i < 5; i += 1) {
        h.clock.advanceMinutes(1);
        ids.push(await conversation(t));
      }
      const seen: string[] = [];
      let cursor = '';
      for (let page = 0; page < 3; page += 1) {
        const response = await h.api(t, 'owner', 'GET', `/conversations?limit=2${cursor}`);
        seen.push(...items(response).map((item) => String(item['id'])));
        cursor = response.body['nextCursor'] ? `&cursor=${String(response.body['nextCursor'])}` : '';
      }
      expect(seen).toEqual([...ids].reverse());
      expect(cursor).toBe('');
      const oldest = await h.api(t, 'owner', 'GET', '/conversations?sort=oldest&limit=2');
      expect(items(oldest).map((item) => item['id'])).toEqual(ids.slice(0, 2));
    });

    it('cada negocio ve solo lo suyo: lo ajeno es 404', async () => {
      const a = await people();
      const b = await people();
      const id = await conversation(a);
      expect(items(await h.api(b, 'owner', 'GET', '/conversations'))).toEqual([]);
      const contactOfA = String((await view(a, id)).body['contactId']);
      expect(items(await h.api(b, 'owner', 'GET', `/conversations?contactId=${contactOfA}`))).toEqual([]);
      expect((await view(b, id)).status).toBe(404);
      expect((await act(b, 'owner', id, 'take')).status).toBe(404);
      expect((await h.api(b, 'owner', 'GET', `/conversations/${id}/messages`)).status).toBe(404);
    });

    it('los mensajes salen en orden cronológico y se piden por páginas hacia atrás', async () => {
      const t = await people();
      const id = await conversation(t, { phone: '+573115550000', text: 'uno' });
      for (const text of ['dos', 'tres', 'cuatro', 'cinco']) {
        h.clock.advanceMinutes(1);
        await inbound(t, { phone: '+573115550000', text });
      }
      const latest = await h.api(t, 'viewer', 'GET', `/conversations/${id}/messages?limit=2`);
      expect(items(latest).map((message) => message['content'])).toEqual(['cuatro', 'cinco']);
      const older = await h.api(t, 'viewer', 'GET', `/conversations/${id}/messages?limit=2&cursor=${String(latest.body['nextCursor'])}`);
      expect(items(older).map((message) => message['content'])).toEqual(['dos', 'tres']);
      const oldest = await h.api(t, 'viewer', 'GET', `/conversations/${id}/messages?limit=2&cursor=${String(older.body['nextCursor'])}`);
      expect(items(oldest).map((message) => message['content'])).toEqual(['uno']);
      expect(oldest.body['nextCursor']).toBeNull();
    });

    it('sin sesión, 401', async () => {
      expect((await h.call('GET', '/conversations')).status).toBe(401);
      expect((await h.call('GET', '/events')).status).toBe(401);
    });
  });

  describe('atender: tomar, asignar, liberar y cerrar', () => {
    it('tomar: la deja con quien la toma y sin no leídos; repetirlo no cambia nada; otra persona recibe 409', async () => {
      const t = await people();
      const id = await conversation(t);
      const taken = await act(t, 'agent', id, 'take');
      expect(taken.body).toMatchObject({ status: 'agent_active', assigneeId: t.userIds.agent, unreadCount: 0 });
      expect((await act(t, 'agent', id, 'take')).status).toBe(200);
      const other = await act(t, 'admin', id, 'take');
      expect(conflict(other)).toEqual([409, 'conversation_conflict']);
      expect(Object(other.body['details'])).toMatchObject({ currentStatus: 'agent_active', assigneeId: t.userIds.agent });
    });

    it('dos personas toman a la vez: gana una y la otra recibe 409', async () => {
      const t = await people();
      const id = await conversation(t);
      const results = await Promise.all([act(t, 'agent', id, 'take'), act(t, 'admin', id, 'take'), act(t, 'owner', id, 'take')]);
      expect(results.filter((result) => result.status === 200)).toHaveLength(1);
      expect(results.filter((result) => result.status === 409)).toHaveLength(2);
    });

    it('viewer no atiende: tomar, escribir, liberar, cerrar y asignar son 403', async () => {
      const t = await people();
      const id = await conversation(t);
      for (const action of ['take', 'release', 'close']) expect((await act(t, 'viewer', id, action)).status, action).toBe(403);
      expect((await act(t, 'viewer', id, 'messages', { text: 'hola' })).status).toBe(403);
      expect((await h.api(t, 'viewer', 'PATCH', `/conversations/${id}/assignment`, { assigneeId: t.userIds.agent })).status).toBe(403);
    });


    it('asignar es de owner y admin: a una persona activa que pueda atender, o a nadie (vuelve a la cola)', async () => {
      const t = await people();
      const id = await conversation(t);
      const assign = (role: Role, assigneeId: string | null) => h.api(t, role, 'PATCH', `/conversations/${id}/assignment`, { assigneeId });
      expect((await assign('agent', t.userIds.agent)).status).toBe(403);
      expect((await assign('owner', t.userIds.viewer)).status).toBe(422);
      expect((await assign('owner', 'usr_que_no_existe')).status).toBe(422);
      await h.mongo.db.collection('memberships').updateOne({ tenantId: t.tenantId, userId: t.userIds.agent }, { $set: { status: 'disabled' } });
      expect((await assign('owner', t.userIds.agent)).status).toBe(422);
      await h.mongo.db.collection('memberships').updateOne({ tenantId: t.tenantId, userId: t.userIds.agent }, { $set: { status: 'active' } });

      const assigned = await assign('admin', t.userIds.agent);
      expect(assigned.body).toMatchObject({ status: 'agent_active', assigneeId: t.userIds.agent });
      const queued = await assign('owner', null);
      expect(queued.body).toMatchObject({ status: 'waiting_agent', assigneeId: null });
      await act(t, 'owner', id, 'close');
      expect(conflict(await assign('owner', t.userIds.agent))).toEqual([409, 'conversation_conflict']);
    });

    it('liberar: quien la atiende (u owner y admin) la devuelve a la cola; otra persona del equipo no', async () => {
      const t = await people();
      const id = await conversation(t);
      await act(t, 'agent', id, 'take');
      expect((await act(t, 'viewer', id, 'release')).status).toBe(403);
      expect((await act(t, 'agent', id, 'release')).status).toBe(200);

      const again = await conversation(t, { phone: '+573126660000' });
      await act(t, 'admin', again, 'take');
      expect(conflict(await act(t, 'agent', again, 'take'))).toEqual([409, 'conversation_conflict']);
      expect((await act(t, 'agent', again, 'release')).status).toBe(403);
      const released = await act(t, 'owner', again, 'release');
      expect(released.body).toMatchObject({ status: 'waiting_agent', assigneeId: null });
      expect((await act(t, 'agent', again, 'take')).status).toBe(200);
    });

    it('cerrar: la propia o la sin asignar; owner y admin cualquiera; repetir o escribir después es 409', async () => {
      const t = await people();
      const mine = await conversation(t, { phone: '+573131110000' });
      const taken = await conversation(t, { phone: '+573131110001' });
      await act(t, 'agent', mine, 'take');
      await act(t, 'admin', taken, 'take');
      expect((await act(t, 'agent', taken, 'close')).status).toBe(403);
      const closed = await act(t, 'agent', mine, 'close');
      expect(closed.body).toMatchObject({ status: 'closed', responseDueAt: null });
      expect(conflict(await act(t, 'agent', mine, 'close'))).toEqual([409, 'conversation_conflict']);
      expect(conflict(await act(t, 'agent', mine, 'messages', { text: 'tarde' }))).toEqual([409, 'conversation_conflict']);
      expect((await act(t, 'owner', taken, 'close')).status).toBe(200);
    });
  });

  describe('responder', () => {
    it('quien escribe toma la conversación: mensaje saliente del agente, sin no leídos ni respuesta pendiente', async () => {
      const t = await people();
      const id = await conversation(t, { text: '¿Cuánto cuesta?' });
      const sent = await act(t, 'agent', id, 'messages', { text: '  Cuesta $50.000  ' });
      expect(sent.status).toBe(201);
      expect(sent.body).toMatchObject({ direction: 'outbound', author: 'agent', type: 'text', content: 'Cuesta $50.000', deliveryStatus: 'sent' });
      expect(String(sent.body['id'])).toMatch(/^msg_/);
      const shown = await view(t, id);
      expect(shown.body).toMatchObject({ status: 'agent_active', assigneeId: t.userIds.agent, unreadCount: 0, lastMessagePreview: 'Cuesta $50.000', lastMessageDirection: 'outbound', responseDueAt: null });
    });

    it('si la atiende otra persona, 409; el cliente que vuelve a escribir deja la respuesta pendiente con su plazo', async () => {
      const t = await people();
      const id = await conversation(t, { phone: '+573142220000' });
      await act(t, 'agent', id, 'messages', { text: 'Hola' });
      expect(conflict(await act(t, 'admin', id, 'messages', { text: 'Yo también' }))).toEqual([409, 'conversation_conflict']);
      h.clock.advanceMinutes(5);
      await inbound(t, { phone: '+573142220000', text: 'Sigo esperando' });
      const shown = await view(t, id);
      expect(shown.body).toMatchObject({ unreadCount: 1, lastMessageDirection: 'inbound' });
      expect(new Date(String(shown.body['responseDueAt'])).getTime() - h.clock.now().getTime()).toBe(15 * 60_000);
    });

    it('valida el texto (1 a 4096 caracteres) y rechaza archivos por ahora (422)', async () => {
      const t = await people();
      const id = await conversation(t);
      for (const text of ['', '   ', 'x'.repeat(4097)]) expect((await act(t, 'agent', id, 'messages', { text })).status).toBe(422);
      expect((await act(t, 'agent', id, 'messages', { text: 'x'.repeat(4096) })).status).toBe(201);
      expect((await act(t, 'agent', id, 'messages', { text: 'mira', mediaUrl: 'https://cdn.test/a.png' })).status).toBe(422);
    });

    it('WhatsApp: dentro de la ventana el mensaje queda pendiente de envío; pasadas 24 horas, 422 outside_window y no se guarda', async () => {
      const t = await people();
      expect((await h.connectChannel(t, { type: 'whatsapp', grant: { externalId: 'pn_conv_1' } })).channelId).not.toBeNull();
      const id = await conversation(t, { channel: 'whatsapp', phone: '+573153330000' });
      const inside = await act(t, 'agent', id, 'messages', { text: 'Hola' });
      expect(inside.body).toMatchObject({ deliveryStatus: 'pending' });
      h.clock.advanceMinutes(25 * 60);
      const late = await act(t, 'agent', id, 'messages', { text: 'Tarde' });
      expect([late.status, Object(late.body['details'])['code']]).toEqual([422, 'outside_window']);
      const contents = items(await h.api(t, 'owner', 'GET', `/conversations/${id}/messages`)).map((message) => message['content']);
      expect(contents).toHaveLength(2);
      expect(contents).not.toContain('Tarde');
    });

    it('si el canal falla, el mensaje queda guardado como fallido y no se pierde', async () => {
      const t = await people();
      const id = await conversation(t, { phone: '+573164440000' });
      const result = await sendMessage(failingDeps, actorOf(t), id, { text: 'No sale' });
      expect(result).toMatchObject({ deliveryStatus: 'failed', failureCode: 'provider_error' });
      const stored = await h.mongo.db.collection('messages').findOne({ tenantId: t.tenantId, conversationId: id, author: 'agent' });
      expect(stored).toMatchObject({ deliveryStatus: 'failed', failureCode: 'provider_error', content: 'No sale' });
    });
  });

  describe('plan vencido', () => {
    it('los mensajes del cliente siguen entrando y se leen; responder, tomar y cerrar piden plan (402 trial_expired)', async () => {
      const t = await people();
      const id = await conversation(t, { phone: '+573175550000' });
      h.clock.advanceMinutes(4 * 24 * 60);
      expect((await inbound(t, { phone: '+573175550000', text: 'Sigo aquí' })).duplicate).toBe(false);
      expect((await view(t, id)).body['unreadCount']).toBe(2);
      for (const attempt of [act(t, 'agent', id, 'take'), act(t, 'agent', id, 'messages', { text: 'hola' }), act(t, 'owner', id, 'close')]) {
        expect(conflict(await attempt)).toEqual([402, 'trial_expired']);
      }
    });
  });

  describe('avisos en tiempo real (GET /events)', () => {
    const open = async (token: string, headers: Record<string, string> = {}) => {
      await h.app.listen({ port: 0, host: '127.0.0.1' }).catch(() => undefined);
      const address = h.app.server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      const controller = new AbortController();
      const response = await fetch(`http://127.0.0.1:${String(port)}/api/v1/events`, { headers: { authorization: `Bearer ${token}`, ...headers }, signal: controller.signal });
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      /** Lee hasta que el texto acumulado cumpla la condición (o pasen unos segundos). */
      const until = async (done: (text: string) => boolean): Promise<string> => {
        for (let i = 0; i < 40 && !done(buffer); i += 1) {
          const chunk = await Promise.race([reader?.read(), new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 250))]);
          if (chunk && !chunk.done) buffer += decoder.decode(chunk.value);
        }
        return buffer;
      };
      return { response, until, close: () => controller.abort() };
    };

    it('entrega solo los eventos del negocio de la sesión, con identificadores y sin datos personales', async () => {
      const mine = await people();
      const other = await people();
      const stream = await open(mine.tokens.viewer);
      expect(stream.response.status).toBe(200);
      expect(stream.response.headers.get('content-type')).toContain('text/event-stream');
      expect(stream.response.headers.get('x-accel-buffering')).toBe('no');

      const id = await conversation(mine, { phone: '+573186660000', name: 'Nombre Privado' });
      const foreign = await conversation(other, { phone: '+573186660001' });
      await act(mine, 'agent', id, 'take');
      await act(other, 'agent', foreign, 'take');
      const text = await stream.until((received) => received.includes('conversation.updated'));
      stream.close();
      expect(text).toContain('event: conversation.updated');
      expect(text).toContain(id);
      expect(text).not.toContain(foreign);
      expect(text).not.toContain('Nombre Privado');
    });

    it('reanuda con Last-Event-ID: repite solo lo que no se vio', async () => {
      const t = await people();
      const id = await conversation(t, { phone: '+573197770000' });
      const second = await conversation(t, { phone: '+573197770001' });
      await act(t, 'agent', id, 'take');
      await act(t, 'agent', second, 'take');
      const stream = await open(t.tokens.owner, { 'last-event-id': '0' });
      const text = await stream.until((received) => received.split('event: conversation.updated').length > 2);
      stream.close();
      expect(text).toContain(id);
      expect(text).toContain(second);
    });
  });
});
