import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WOMPI_KEYS, connectWompi, startHarness, type ApiResult, type Harness, type TestTenant } from '../../../testing/harness.js';
import { newId } from '../../../shared/ids.js';
import { featureNotInPlan } from '../../../shared/errors.js';
import { createFieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { createConnectSession, type ChannelDeps } from '../application/useCases.js';
import { signMetaBody } from '../domain/rules.js';

type Json = Record<string, unknown>;

describe('canales: conexión con Meta, webhook, envío y avisos de pedidos (API completa, Mongo y Meta simulados)', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });
  const reset = () => h.meta.reset();

  let seq = 0;
  const unique = (prefix: string): string => `${prefix}_${(seq += 1)}_${Math.random().toString(36).slice(2, 8)}`;
  const items = (response: ApiResult): Json[] => (Array.isArray(response.body['items']) ? response.body['items'].map((item) => Object(item)) : []);
  const channels = (t: TestTenant) => h.api(t, 'owner', 'GET', '/channels');
  const whatsapp = async (t: TestTenant, externalId = unique('pn')): Promise<{ channelId: string; externalId: string }> => {
    const done = await h.connectChannel(t, { type: 'whatsapp', name: 'WhatsApp Ventas', grant: { externalId, displayPhone: '+57 300 111 2233' } });
    if (done.channelId === null) throw new Error('El canal de prueba no se conectó: ' + done.location);
    return { channelId: done.channelId, externalId };
  };

  const waEvent = (phoneNumberId: string, value: { messages?: Json[]; statuses?: Json[] } = {}): Json => ({
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'waba_1',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: { display_phone_number: '573001112233', phone_number_id: phoneNumberId },
              contacts: [{ profile: { name: 'Ana Pérez' }, wa_id: '573157778899' }],
              ...value,
            },
          },
        ],
      },
    ],
  });
  const waText = (id: string, body = 'Hola, quiero saber el precio', from = '573157778899'): Json => ({
    id,
    from,
    timestamp: String(Math.floor(h.clock.now().getTime() / 1000)),
    type: 'text',
    text: { body },
  });
  const conversationsOf = (t: TestTenant) => h.mongo.db.collection('conversations').find({ tenantId: t.tenantId }).toArray();
  // Sin el aviso `bot_paused` del sistema: estos tenants no activaron el bot, así que cada conversación nueva lo trae (B16).
  const messagesOf = (t: TestTenant) => h.mongo.db.collection('messages').find({ tenantId: t.tenantId, type: { $ne: 'bot_paused' } }).sort({ createdAt: 1, _id: 1 }).toArray();

  describe('conexión de un canal', () => {
    it('conecta WhatsApp: redirige al panel con el canal, lo lista sin token y guarda el token cifrado', async () => {
      const t = await h.newTenant();
      const done = await h.connectChannel(t, { type: 'whatsapp', name: ' WhatsApp Ventas ', grant: { externalId: unique('pn'), displayPhone: '+57 300 111 2233' } });
      expect(done.session.status).toBe(201);
      expect(done.callback.status).toBe(302);
      expect(done.location).toMatch(/\/channels\?connected=chn_/);
      expect(done.channelId).not.toBeNull();
      expect(done.location).not.toContain('person_');

      const listed = await channels(t);
      expect(items(listed)).toEqual([
        expect.objectContaining({ id: done.channelId, name: 'WhatsApp Ventas', type: 'whatsapp', status: 'connected', phoneNumber: '+573001112233', statusReason: null }),
      ]);
      // El token nunca sale en una respuesta; en la base solo vive cifrado.
      expect(listed.raw).not.toMatch(/person_|page_|sealed|accessToken|access_token/);
      const doc = await h.docById('channels', String(done.channelId));
      expect(String(doc?.['sealedToken'])).toMatch(/^v1\./);
      expect(JSON.stringify(doc)).not.toContain(done.code);
      expect((await h.api(t, 'viewer', 'GET', '/channels')).status).toBe(200);
    });

    it('conecta Messenger e Instagram con el token de la página y la cuenta como etiqueta', async () => {
      const t = await h.newTenant();
      const ig = await h.connectChannel(t, { type: 'instagram', name: 'Instagram', grant: { externalId: unique('ig'), parentId: unique('pg'), username: 'mi_tienda' } });
      expect(ig.channelId).not.toBeNull();
      const fb = await h.connectChannel(t, { type: 'messenger', name: 'Messenger', grant: { externalId: unique('pg') } });
      expect(fb.channelId).not.toBeNull();
      const byType = Object.fromEntries(items(await channels(t)).map((channel) => [String(channel['type']), channel]));
      expect(byType['instagram']).toMatchObject({ accountLabel: '@mi_tienda', phoneNumber: null });
      expect(byType['messenger']).toMatchObject({ accountLabel: 'Página de la tienda' });
    });

    /** Cabecera con la cookie que el navegador recibió al crear la sesión. */
    const browserOf = (session: { headers: Record<string, string> }) => ({ cookie: String(session.headers['set-cookie']).split(';')[0] ?? '' });

    it('quien autoriza con el enlace de otro negocio no conecta su cuenta a ese negocio', async () => {
      const attacker = await h.newTenant();
      const own = await h.api(attacker, 'owner', 'POST', '/channels/connect-sessions', { type: 'messenger', name: 'Trampa' });
      const state = new URL(String(own.body['authorizationUrl'])).searchParams.get('state') ?? '';
      expect(String(own.headers['set-cookie'])).toMatch(/channel_connect=.+HttpOnly.+SameSite=Lax/i);

      // La otra persona abre el enlace en su navegador (sin la cookie, o con la de una conexión suya) y autoriza.
      const code = h.meta.grant({ type: 'messenger', externalId: unique('pg') });
      const other = await h.api(await h.newTenant(), 'owner', 'POST', '/channels/connect-sessions', { type: 'messenger', name: 'Propia' });
      const callback = await h.call('GET', `/channels/connect/callback?code=${code}&state=${state}`, undefined, browserOf(other));

      expect(new URL(callback.headers['location'] ?? '').searchParams.get('error')).toBe('state_mismatch');
      expect(items(await channels(attacker))).toHaveLength(0);
    });

    it('state inventado, repetido, vencido o con error del proveedor termina en un código cerrado y no conecta nada', async () => {
      const t = await h.newTenant();
      const first = await h.connectChannel(t, { type: 'whatsapp', grant: { externalId: unique('pn') } });
      expect(first.error).toBeNull();
      // Repetido: el state ya se consumió.
      const replay = await h.call('GET', `/channels/connect/callback?code=${first.code}&state=${first.state}`);
      expect(new URL(replay.headers['location'] ?? '').searchParams.get('error')).toBe('state_mismatch');
      // Ajeno o inventado.
      const forged = await h.call('GET', '/channels/connect/callback?code=x&state=inventado');
      expect(new URL(forged.headers['location'] ?? '').searchParams.get('error')).toBe('state_mismatch');
      const missing = await h.call('GET', '/channels/connect/callback?code=x');
      expect(new URL(missing.headers['location'] ?? '').searchParams.get('error')).toBe('state_mismatch');

      // Vencido a los 10 minutos.
      const stale = await h.api(t, 'owner', 'POST', '/channels/connect-sessions', { type: 'messenger', name: 'Messenger' });
      const state = new URL(String(stale.body['authorizationUrl'])).searchParams.get('state') ?? '';
      h.clock.advanceMinutes(11);
      const code = h.meta.grant({ type: 'messenger', externalId: unique('pg') });
      const expired = await h.call('GET', `/channels/connect/callback?code=${code}&state=${state}`, undefined, browserOf(stale));
      expect(new URL(expired.headers['location'] ?? '').searchParams.get('error')).toBe('session_expired');

      // La persona cancela en Meta, o no eligió ninguna cuenta.
      const cancelled = await h.api(t, 'owner', 'POST', '/channels/connect-sessions', { type: 'messenger', name: 'Messenger' });
      const cancelledState = new URL(String(cancelled.body['authorizationUrl'])).searchParams.get('state') ?? '';
      const denied = await h.call('GET', `/channels/connect/callback?error=access_denied&state=${cancelledState}`, undefined, browserOf(cancelled));
      expect(new URL(denied.headers['location'] ?? '').searchParams.get('error')).toBe('access_denied');
      const none = await h.connectChannel(t, { type: 'messenger', grant: { externalId: unique('pg'), empty: true } });
      expect(none.error).toBe('access_denied');
      // Meta caído al cambiar el código.
      h.meta.oauthDown = true;
      const down = await h.connectChannel(t, { type: 'messenger', grant: { externalId: unique('pg') } });
      expect(down.error).toBe('provider_unavailable');
      reset();
      expect(items(await channels(t))).toHaveLength(1);
    });

    it('respeta el cupo y la función del plan; reconectar no gasta cupo; una cuenta no se conecta a dos negocios', async () => {
      const t = await h.newTenant();
      const first = await whatsapp(t);
      await whatsapp(t);
      const third = await h.api(t, 'owner', 'POST', '/channels/connect-sessions', { type: 'whatsapp', name: 'Tercero' });
      expect([third.status, third.body['code']]).toEqual([402, 'plan_limit_reached']);
      // En el límite, reconectar el mismo canal sí se puede y no crea otro.
      const again = await h.connectChannel(t, { type: 'whatsapp', reconnectChannelId: first.channelId, grant: { externalId: first.externalId } });
      expect(again.channelId).toBe(first.channelId);
      expect(items(await channels(t))).toHaveLength(2);
      // Reconectar con otra cuenta distinta no cambia a qué número apunta el canal.
      const other = await h.connectChannel(t, { type: 'whatsapp', reconnectChannelId: first.channelId, grant: { externalId: unique('pn') } });
      expect(other.error).toBe('access_denied');

      // Otro negocio no puede conectar el mismo número.
      const rival = await h.newTenant();
      const stolen = await h.connectChannel(rival, { type: 'whatsapp', grant: { externalId: first.externalId } });
      expect(stolen.error).toBe('access_denied');
      expect(items(await channels(rival))).toHaveLength(0);
      // Ni reconectar el canal de otro negocio.
      expect((await h.api(rival, 'owner', 'POST', '/channels/connect-sessions', { type: 'whatsapp', name: 'Otro canal', reconnectChannelId: first.channelId })).status).toBe(404);

    });

    it('con la prueba vencida no se conecta; el chat de la tienda no se conecta; solo owner y admin; el uso del plan cuenta los canales', async () => {
      const t = await h.newTenant();
      const webchat = await h.api(t, 'owner', 'POST', '/channels/connect-sessions', { type: 'webchat', name: 'Chat' });
      expect(webchat.status).toBe(422);
      expect((await h.api(t, 'owner', 'POST', '/channels/connect-sessions', { type: 'whatsapp', name: 'x' })).status).toBe(422);
      for (const role of ['agent', 'viewer'] as const) {
        expect((await h.api(t, role, 'POST', '/channels/connect-sessions', { type: 'whatsapp', name: 'WhatsApp' })).status).toBe(403);
      }
      expect((await h.call('POST', '/channels/connect-sessions', { type: 'whatsapp', name: 'WhatsApp' })).status).toBe(401);
      await whatsapp(t);
      expect(Object(Object((await h.api(t, 'owner', 'GET', '/billing/entitlements')).body)['usage'])['channels']).toBe(1);

      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'trialing', trialEndsAt: new Date(h.clock.now().getTime() - 1000) } });
      const blocked = await h.api(t, 'owner', 'POST', '/channels/connect-sessions', { type: 'messenger', name: 'Messenger' });
      expect([blocked.status, blocked.body['code']]).toEqual([402, 'trial_expired']);
      expect((await channels(t)).status).toBe(200);
    });

    it('pausar, reanudar y eliminar: needs_attention no se marca a mano; otro negocio recibe 404; las conversaciones se conservan', async () => {
      const t = await h.newTenant();
      const channel = await whatsapp(t);
      const pause = await h.api(t, 'admin', 'PATCH', `/channels/${channel.channelId}`, { status: 'disconnected' });
      expect(pause.body).toMatchObject({ status: 'disconnected', statusReason: null });
      expect((await h.api(t, 'owner', 'PATCH', `/channels/${channel.channelId}`, { status: 'connected' })).body).toMatchObject({ status: 'connected' });
      expect((await h.api(t, 'owner', 'PATCH', `/channels/${channel.channelId}`, { status: 'needs_attention' })).status).toBe(422);
      expect((await h.api(t, 'agent', 'PATCH', `/channels/${channel.channelId}`, { status: 'disconnected' })).status).toBe(403);

      const rival = await h.newTenant();
      expect((await h.api(rival, 'owner', 'PATCH', `/channels/${channel.channelId}`, { status: 'disconnected' })).status).toBe(404);
      expect((await h.api(rival, 'owner', 'DELETE', `/channels/${channel.channelId}`)).status).toBe(404);

      await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(unique('wamid'))] }));
      expect(await conversationsOf(t)).toHaveLength(1);
      expect((await h.api(t, 'owner', 'DELETE', `/channels/${channel.channelId}`)).status).toBe(204);
      expect(items(await channels(t))).toHaveLength(0);
      expect(await conversationsOf(t)).toHaveLength(1);
      expect(h.meta.calls.some((call) => call.method === 'DELETE' && call.path.endsWith('/subscribed_apps'))).toBe(true);
    });
  });

  describe('plan sin Instagram (el catálogo actual incluye la función en todos los planes: se prueba el caso de uso con una guarda que la niega)', () => {
    it('responde 402 feature_not_in_plan antes de crear la sesión', async () => {
      const saved: string[] = [];
      const deps: ChannelDeps = {
        channels: {
          insert: async () => 'created',
          find: async () => null,
          list: async () => ({ items: [], next: null }),
          countQuota: async () => 0,
          findFirstOfType: async () => null,
          findByExternalId: async () => null,
          update: async () => null,
          flagAttention: async () => undefined,
          renew: async () => null,
          remove: async () => null,
        },
        sessions: { save: async (record) => void saved.push(record.stateHash), consume: async () => null },
        provider: { isConfigured: () => true, authorizationUrl: () => 'https://x.test', exchangeCode: async () => '', discoverAccount: async () => null, subscribe: async () => undefined, unsubscribe: async () => undefined },
        cipher: createFieldCipher({ currentId: 'k', keys: new Map([['k', Buffer.alloc(32, 1)]]) }),
        gate: {
          requireWritable: async () => undefined,
          requireFeature: async () => Promise.reject(featureNotInPlan({ feature: 'channels.instagram', requiredPlan: 'pro', currentPlan: 'free' })),
          requireWithinLimit: async () => undefined,
        },
        clock: h.clock,
      };
      await expect(createConnectSession(deps, { tenantId: 'ten_x', userId: 'usr_x' }, { type: 'instagram', name: 'Instagram' })).rejects.toMatchObject({ statusCode: 402, code: 'feature_not_in_plan' });
      expect(saved).toHaveLength(0);
    });
  });

  describe('webhook de Meta: entrada', () => {
    it('responde el desafío solo con el token de verificación correcto', async () => {
      const ok = await h.metaChallenge({ 'hub.mode': 'subscribe', 'hub.verify_token': h.meta.verifyToken, 'hub.challenge': '1158201444' });
      expect([ok.status, ok.raw]).toEqual([200, '1158201444']);
      expect((await h.metaChallenge({ 'hub.mode': 'subscribe', 'hub.verify_token': 'otro-token', 'hub.challenge': '1' })).status).toBe(403);
      expect((await h.metaChallenge({ 'hub.mode': 'subscribe', 'hub.challenge': '1' })).status).toBe(403);
      expect((await h.metaChallenge({ 'hub.mode': 'unsubscribe', 'hub.verify_token': h.meta.verifyToken, 'hub.challenge': '1' })).status).toBe(403);
    });

    it('con firma válida crea contacto, conversación y mensaje; reenviar el mismo wamid no duplica nada', async () => {
      const t = await h.newTenant();
      const channel = await whatsapp(t);
      const wamid = unique('wamid');
      const first = await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(wamid)] }));
      expect([first.status, first.body]).toEqual([200, { received: true }]);

      const contacts = await h.mongo.db.collection('contacts').find({ tenantId: t.tenantId }).toArray();
      expect(contacts).toHaveLength(1);
      expect(contacts[0]).toMatchObject({ phone: '+573157778899', fullName: 'Ana Pérez' });
      const conversations = await conversationsOf(t);
      expect(conversations).toHaveLength(1);
      expect(conversations[0]).toMatchObject({ channel: 'whatsapp', channelId: channel.channelId, status: 'waiting_agent', unreadCount: 1 });
      expect(conversations[0]?.['whatsappWindowEndsAt']).toBeInstanceOf(Date);
      expect(await messagesOf(t)).toHaveLength(1);

      for (let attempt = 0; attempt < 3; attempt += 1) expect((await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(wamid)] }))).status).toBe(200);
      expect(await messagesOf(t)).toHaveLength(1);
      expect((await conversationsOf(t))[0]).toMatchObject({ unreadCount: 1 });

      // Otro mensaje de la misma persona entra a la misma conversación.
      await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(unique('wamid'), 'Sigo aquí')] }));
      expect(await conversationsOf(t)).toHaveLength(1);
      expect((await conversationsOf(t))[0]).toMatchObject({ unreadCount: 2 });
      const panel = await h.api(t, 'viewer', 'GET', '/conversations');
      expect(items(panel)[0]).toMatchObject({ channel: 'whatsapp', contactName: 'Ana Pérez', lastMessagePreview: 'Sigo aquí' });
    });

    it('firma inválida, ausente o de otro cuerpo responde 401 y no escribe nada', async () => {
      const t = await h.newTenant();
      const channel = await whatsapp(t);
      const payload = waEvent(channel.externalId, { messages: [waText(unique('wamid'))] });
      const wrongSecret = signMetaBody('otro-secreto-distinto', Buffer.from(JSON.stringify(payload)));
      const otherBody = signMetaBody(h.meta.appSecret, Buffer.from('{}'));
      for (const signature of [null, 'sha256=' + 'a'.repeat(64), wrongSecret, otherBody, 'sha1=abc', '']) {
        const rejected = await h.metaWebhook(payload, { signature });
        expect([rejected.status, rejected.body['code']]).toEqual([401, 'unauthenticated']);
      }
      expect(await conversationsOf(t)).toHaveLength(0);
      expect(await messagesOf(t)).toHaveLength(0);
      expect(await h.mongo.db.collection('contacts').countDocuments({ tenantId: t.tenantId })).toBe(0);
    });

    it('un phone_number_id ajeno responde 200 y no crea nada; el negocio sale del canal, nunca del cuerpo', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      const channelA = await whatsapp(a);
      const channelB = await whatsapp(b);
      const before = await h.mongo.db.collection('conversations').countDocuments();
      const unknown = await h.metaWebhook(waEvent('numero-que-no-existe', { messages: [waText(unique('wamid'))] }));
      expect(unknown.status).toBe(200);
      expect(await h.mongo.db.collection('conversations').countDocuments()).toBe(before);

      // Un cuerpo que intenta nombrar a otro negocio no cambia a quién se le guarda.
      const sneaky = { ...waEvent(channelA.externalId, { messages: [waText(unique('wamid'))] }), tenantId: b.tenantId };
      await h.metaWebhook(sneaky);
      expect(await conversationsOf(a)).toHaveLength(1);
      expect(await conversationsOf(b)).toHaveLength(0);
      await h.metaWebhook(waEvent(channelB.externalId, { messages: [waText(unique('wamid'))] }));
      expect(await conversationsOf(b)).toHaveLength(1);
      // Cuerpos que no son eventos conocidos se aceptan sin escribir.
      expect((await h.metaWebhook({ object: 'application', entry: [] })).status).toBe(200);
      expect((await h.metaWebhook({ cualquier: 'cosa' })).status).toBe(200);
      expect((await h.metaWebhook(null, { rawBody: 'no es json' })).status).toBe(400);
    });

    it('guarda los mensajes aunque la prueba haya vencido, y traduce adjuntos, botones y reacciones', async () => {
      const t = await h.newTenant();
      const channel = await whatsapp(t);
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'trialing', trialEndsAt: new Date(h.clock.now().getTime() - 1000) } });
      const image = unique('wamid');
      await h.metaWebhook(
        waEvent(channel.externalId, {
          messages: [
            waText(unique('wamid'), 'Texto'),
            { id: image, from: '573157778899', timestamp: String(Math.floor(h.clock.now().getTime() / 1000)), type: 'image', image: { caption: 'Mira esto' } },
            { id: unique('wamid'), from: '573157778899', type: 'audio', audio: {} },
            { id: unique('wamid'), from: '573157778899', type: 'interactive', interactive: { button_reply: { title: 'Sí, confirmo' } } },
            { id: unique('wamid'), from: '573157778899', type: 'reaction', reaction: { emoji: '👍' } },
          ],
        }),
      );
      const stored = await messagesOf(t);
      expect(stored.map((message) => [message['type'], message['content']])).toEqual([
        ['text', 'Texto'],
        ['image', 'Mira esto'],
        ['audio', 'Audio recibido'],
        ['text', 'Sí, confirmo'],
      ]);
      expect(stored.every((message) => message['mediaUrl'] === null)).toBe(true);
    });

    it('Messenger e Instagram: entra por el id de la página o de la cuenta, ignora los ecos y usa un identificador con prefijo', async () => {
      const t = await h.newTenant();
      const page = unique('pg');
      const igId = unique('ig');
      await h.connectChannel(t, { type: 'messenger', grant: { externalId: page } });
      await h.connectChannel(t, { type: 'instagram', grant: { externalId: igId, parentId: unique('pg') } });
      const event = (object: string, id: string, mid: string, extra: Json = {}): Json => ({
        object,
        entry: [{ id, time: 1, messaging: [{ sender: { id: '9001' }, recipient: { id }, timestamp: h.clock.now().getTime(), message: { mid, text: 'Hola desde la red', ...extra } }] }],
      });
      expect((await h.metaWebhook(event('page', page, unique('mid')))).status).toBe(200);
      expect((await h.metaWebhook(event('instagram', igId, unique('mid')))).status).toBe(200);
      expect((await h.metaWebhook(event('page', page, unique('mid'), { is_echo: true }))).status).toBe(200);
      // Un evento de Instagram dirigido al id de una página de Messenger no se mezcla.
      expect((await h.metaWebhook(event('instagram', page, unique('mid')))).status).toBe(200);
      const conversations = await conversationsOf(t);
      expect(conversations.map((conversation) => [conversation['channel'], conversation['contactPhone']]).sort()).toEqual([
        ['instagram', 'ig:9001'],
        ['messenger', 'fb:9001'],
      ]);
    });
  });

  describe('envío por Meta y estados de entrega', () => {
    const reply = (t: TestTenant, id: string, text = 'Claro, te cuento') => h.api(t, 'agent', 'POST', `/conversations/${id}/messages`, { text });
    const firstConversation = async (t: TestTenant): Promise<string> => String((await conversationsOf(t))[0]?.['_id']);
    const statusEvent = (phoneNumberId: string, id: string, status: string, errors?: Json[]): Json =>
      waEvent(phoneNumberId, { statuses: [{ id, status, recipient_id: '573157778899', ...(errors ? { errors } : {}) }] });
    const stored = async (id: string) => h.docById('messages', id);

    it('responde por WhatsApp con el token del canal: queda pending y pasa a sent, delivered y read por el webhook; nunca retrocede', async () => {
      reset();
      const t = await h.newTenant();
      const channel = await whatsapp(t);
      await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(unique('wamid'))] }));
      const conversationId = await firstConversation(t);

      const sent = await reply(t, conversationId);
      expect(sent.status).toBe(201);
      expect(sent.body).toMatchObject({ deliveryStatus: 'pending', failureCode: null });
      expect(h.meta.sent).toHaveLength(1);
      expect(h.meta.sent[0]).toMatchObject({ sendId: channel.externalId, body: { messaging_product: 'whatsapp', to: '573157778899', type: 'text', text: { body: 'Claro, te cuento' } } });
      expect(h.meta.sent[0]?.authorization).toMatch(/^Bearer person_code_/);
      const messageId = String(sent.body['id']);
      const providerId = String((await stored(messageId))?.['providerMessageId']);
      expect(providerId).toMatch(/^wamid\./);

      const dispatch = async (status: string) => h.metaWebhook(statusEvent(channel.externalId, providerId, status));
      await dispatch('sent');
      expect((await stored(messageId))?.['deliveryStatus']).toBe('sent');
      await dispatch('delivered');
      expect((await stored(messageId))?.['deliveryStatus']).toBe('delivered');
      await dispatch('read');
      expect((await stored(messageId))?.['deliveryStatus']).toBe('read');
      // Avisos tardíos o repetidos no retroceden el estado.
      await dispatch('delivered');
      await dispatch('sent');
      await dispatch('failed');
      expect((await stored(messageId))?.['deliveryStatus']).toBe('read');
      const thread = items(await h.api(t, 'owner', 'GET', `/conversations/${conversationId}/messages`));
      expect(thread.find((message) => message['id'] === messageId)).toMatchObject({ deliveryStatus: 'read' });
      // Un estado de un mensaje que no es nuestro no cambia nada y responde 200.
      expect((await dispatch('delivered')).status).toBe(200);
      expect((await h.metaWebhook(statusEvent(channel.externalId, 'wamid.ajeno', 'read'))).status).toBe(200);
    });

    it('un estado failed de Meta marca el mensaje con un código estable (outside_window, undeliverable…)', async () => {
      reset();
      const t = await h.newTenant();
      const channel = await whatsapp(t);
      await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(unique('wamid'))] }));
      const conversationId = await firstConversation(t);
      const first = await reply(t, conversationId, 'Uno');
      const second = await reply(t, conversationId, 'Dos');
      const idOf = async (message: ApiResult) => String((await stored(String(message.body['id'])))?.['providerMessageId']);
      await h.metaWebhook(statusEvent(channel.externalId, await idOf(first), 'failed', [{ code: 131047, title: 'Re-engagement message' }]));
      await h.metaWebhook(statusEvent(channel.externalId, await idOf(second), 'failed', [{ code: 999999 }]));
      expect(await stored(String(first.body['id']))).toMatchObject({ deliveryStatus: 'failed', failureCode: 'outside_window' });
      expect(await stored(String(second.body['id']))).toMatchObject({ deliveryStatus: 'failed', failureCode: 'provider_error' });
    });

    it('si Meta rechaza el token, el mensaje queda failed y el canal pasa a needs_attention sin perder la conversación; reconectar lo devuelve', async () => {
      reset();
      const t = await h.newTenant();
      const channel = await whatsapp(t);
      await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(unique('wamid'))] }));
      const conversationId = await firstConversation(t);
      h.meta.sendMode = { rejectWithCode: 190 };
      const failed = await reply(t, conversationId);
      expect(failed.body).toMatchObject({ deliveryStatus: 'failed', failureCode: 'token_expired' });
      expect(items(await channels(t))[0]).toMatchObject({ status: 'needs_attention', statusReason: 'token_expired' });
      // Con el canal en atención no se vuelve a llamar a Meta.
      h.meta.sendMode = 'ok';
      const sentBefore = h.meta.sent.length;
      expect((await reply(t, conversationId, 'Otra vez')).body).toMatchObject({ deliveryStatus: 'failed', failureCode: 'token_expired' });
      expect(h.meta.sent).toHaveLength(sentBefore);
      expect((await h.api(t, 'owner', 'PATCH', `/channels/${channel.channelId}`, { status: 'connected' })).status).toBe(422);

      const renewed = await h.connectChannel(t, { type: 'whatsapp', reconnectChannelId: channel.channelId, grant: { externalId: channel.externalId } });
      expect(renewed.channelId).toBe(channel.channelId);
      expect(items(await channels(t))[0]).toMatchObject({ status: 'connected', statusReason: null });
      expect((await reply(t, conversationId, 'Ya funciona')).body).toMatchObject({ deliveryStatus: 'pending' });
      expect(await conversationsOf(t)).toHaveLength(1);
    });

    it('permiso revocado, Meta caída y canal en pausa: el mensaje queda guardado como failed y un POST no se reintenta', async () => {
      reset();
      const t = await h.newTenant();
      const channel = await whatsapp(t);
      await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(unique('wamid'))] }));
      const conversationId = await firstConversation(t);

      h.meta.sendMode = 'down';
      const down = await reply(t, conversationId);
      expect(down.body).toMatchObject({ deliveryStatus: 'failed', failureCode: 'provider_error' });
      expect(h.meta.sent).toHaveLength(1);
      expect(items(await channels(t))[0]).toMatchObject({ status: 'connected' });

      h.meta.sendMode = { rejectWithCode: 10 };
      expect((await reply(t, conversationId)).body).toMatchObject({ failureCode: 'permission_revoked' });
      expect(items(await channels(t))[0]).toMatchObject({ status: 'needs_attention', statusReason: 'permission_revoked' });

      await h.connectChannel(t, { type: 'whatsapp', reconnectChannelId: channel.channelId, grant: { externalId: channel.externalId } });
      h.meta.sendMode = 'ok';
      await h.api(t, 'owner', 'PATCH', `/channels/${channel.channelId}`, { status: 'disconnected' });
      const before = h.meta.sent.length;
      expect((await reply(t, conversationId)).body).toMatchObject({ deliveryStatus: 'failed', failureCode: 'channel_disconnected' });
      expect(h.meta.sent).toHaveLength(before);
      // Pausado, el mensaje del cliente igual se guarda.
      await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(unique('wamid'), 'Sigo esperando')] }));
      expect((await messagesOf(t)).some((message) => message['content'] === 'Sigo esperando')).toBe(true);
    });

    it('fuera de las 24 horas responde 422 y no llama a Meta; con la prueba vencida, 402', async () => {
      reset();
      const t = await h.newTenant();
      const channel = await whatsapp(t);
      await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(unique('wamid'))] }));
      const conversationId = await firstConversation(t);
      h.clock.advanceMinutes(25 * 60);
      const late = await reply(t, conversationId);
      expect([late.status, Object(late.body['details'])['code']]).toEqual([422, 'outside_window']);
      expect(h.meta.sent).toHaveLength(0);

      await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(unique('wamid'), 'Volví')] }));
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'trialing', trialEndsAt: new Date(h.clock.now().getTime() - 1000) } });
      const blocked = await reply(t, conversationId);
      expect([blocked.status, blocked.body['code']]).toEqual([402, 'trial_expired']);
      expect(h.meta.sent).toHaveLength(0);
    });

    it('Messenger: responde por la página al identificador de la persona, queda sent y la entrega llega por delivery.mids', async () => {
      reset();
      const t = await h.newTenant();
      const page = unique('pg');
      await h.connectChannel(t, { type: 'messenger', grant: { externalId: page } });
      await h.metaWebhook({ object: 'page', entry: [{ id: page, messaging: [{ sender: { id: '777' }, timestamp: h.clock.now().getTime(), message: { mid: unique('mid'), text: 'Hola' } }] }] });
      const conversationId = await firstConversation(t);
      const sent = await reply(t, conversationId);
      expect(sent.body).toMatchObject({ deliveryStatus: 'sent' });
      expect(h.meta.sent[0]).toMatchObject({ sendId: page, body: { recipient: { id: '777' }, message: { text: 'Claro, te cuento' } } });
      expect(h.meta.sent[0]?.authorization).toMatch(/^Bearer page_code_/);
      const providerId = String((await stored(String(sent.body['id'])))?.['providerMessageId']);
      await h.metaWebhook({ object: 'page', entry: [{ id: page, messaging: [{ sender: { id: '777' }, delivery: { mids: [providerId] } }] }] });
      expect((await stored(String(sent.body['id'])))?.['deliveryStatus']).toBe('delivered');
    });

    it('con dos números de WhatsApp, cada conversación responde por su propio canal', async () => {
      reset();
      const t = await h.newTenant();
      const one = await whatsapp(t);
      const two = await whatsapp(t);
      await h.metaWebhook(waEvent(one.externalId, { messages: [waText(unique('wamid'))] }));
      await h.metaWebhook(waEvent(two.externalId, { messages: [waText(unique('wamid'))] }));
      const conversations = await conversationsOf(t);
      expect(conversations).toHaveLength(2);
      for (const conversation of conversations) await reply(t, String(conversation['_id']));
      expect(h.meta.sent.map((call) => call.sendId).sort()).toEqual([one.externalId, two.externalId].sort());
    });
  });

  describe('avisos de pedidos', () => {
    const noticesOf = async (t: TestTenant, conversationId: string) =>
      (await h.mongo.db.collection('messages').find({ tenantId: t.tenantId, conversationId, type: 'order_event' }).sort({ createdAt: 1, _id: 1 }).toArray()).map((message) => String(message['content']));
    const openConversation = async (t: TestTenant): Promise<string> => {
      const channel = await whatsapp(t);
      await h.metaWebhook(waEvent(channel.externalId, { messages: [waText(unique('wamid'))] }));
      return String((await conversationsOf(t))[0]?.['_id']);
    };

    it('un pedido con conversationId crea su aviso una sola vez por cambio de estado, sin mover la bandeja ni contar como no leído', async () => {
      const t = await h.newTenant();
      const conversationId = await openConversation(t);
      const order = await h.seedOrder(t.tenantId);
      await h.patchDoc('orders', order.id, { conversationId });
      const before = (await conversationsOf(t))[0];

      const confirmed = await h.api(t, 'agent', 'PATCH', `/orders/${order.id}/status`, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' });
      expect(confirmed.status).toBe(200);
      // Repetir el mismo cambio es un conflicto y no crea otro aviso.
      expect((await h.api(t, 'agent', 'PATCH', `/orders/${order.id}/status`, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' })).status).toBe(409);
      expect(await noticesOf(t, conversationId)).toEqual([`Pedido ${order.orderNumber}: confirmado.`]);
      await h.api(t, 'agent', 'PATCH', `/orders/${order.id}/status`, { orderStatus: 'preparing', fromStatus: 'confirmed' });
      expect(await noticesOf(t, conversationId)).toHaveLength(2);

      const notice = await h.mongo.db.collection('messages').findOne({ tenantId: t.tenantId, type: 'order_event' });
      expect(notice).toMatchObject({ author: 'system', deliveryStatus: null, providerMessageId: null });
      const after = (await conversationsOf(t))[0];
      expect([after?.['unreadCount'], after?.['lastMessagePreview'], after?.['lastMessageAt']]).toEqual([before?.['unreadCount'], before?.['lastMessagePreview'], before?.['lastMessageAt']]);
      // El aviso no se envía al cliente por el canal.
      expect(h.meta.sent.filter((call) => JSON.stringify(call.body).includes('Pedido'))).toHaveLength(0);
    });

    it('el pago confirmado crea su aviso una sola vez aunque el webhook de la pasarela se repita', async () => {
      const t = await h.newTenant();
      expect((await connectWompi(h, t)).status).toBe(200);
      const conversationId = await openConversation(t);
      const order = await h.seedOrder(t.tenantId);
      await h.patchDoc('orders', order.id, { conversationId });
      const link = await h.api(t, 'owner', 'POST', `/orders/${order.id}/payment-link`);
      const url = new URL(String(link.body['url']));
      const reference = url.searchParams.get('reference') ?? '';
      const amountCents = Number(url.searchParams.get('amount-in-cents'));
      const transactionId = newId('trx');
      h.meta.reset();
      h.sim.transactions.set(transactionId, { status: 'APPROVED', reference, amountCents, currency: 'COP' });
      for (let attempt = 0; attempt < 3; attempt += 1) {
        expect((await h.webhook(t.tenantId, { transactionId, status: 'APPROVED', reference, amountCents, eventsSecret: WOMPI_KEYS.eventsSecret })).status).toBe(200);
      }
      expect(await noticesOf(t, conversationId)).toEqual([`Pago del pedido ${order.orderNumber}: pagado.`]);
    });

    it('un aviso de un pedido sin conversación o de una conversación ajena no escribe en ningún hilo', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      const conversationOfB = await openConversation(b);
      const order = await h.seedOrder(a.tenantId);
      await h.patchDoc('orders', order.id, { conversationId: conversationOfB });
      expect((await h.api(a, 'owner', 'PATCH', `/orders/${order.id}/status`, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' })).status).toBe(200);
      expect(await noticesOf(b, conversationOfB)).toHaveLength(0);
      const plain = await h.seedOrder(a.tenantId);
      expect((await h.api(a, 'owner', 'PATCH', `/orders/${plain.id}/status`, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' })).status).toBe(200);
    });

    it('GET /events entrega order.created, order.status_changed y payment.confirmed solo del negocio de la sesión, sin datos personales', async () => {
      const t = await h.newTenant();
      const other = await h.newTenant();
      const store = await h.newStore(t);
      const placed = await h.placeOrder(store, { paymentMethodKind: 'bank_transfer' });
      await h.api(t, 'owner', 'PATCH', `/orders/${placed.orderId}/status`, { orderStatus: 'confirmed', fromStatus: 'pending_confirmation' });
      expect((await connectWompi(h, t)).status).toBe(200);
      const link = await h.api(t, 'owner', 'POST', `/orders/${placed.orderId}/payment-link`);
      const url = new URL(String(link.body['url']));
      const reference = url.searchParams.get('reference') ?? '';
      const amountCents = Number(url.searchParams.get('amount-in-cents'));
      const transactionId = newId('trx');
      h.sim.transactions.set(transactionId, { status: 'APPROVED', reference, amountCents, currency: 'COP' });
      await h.webhook(t.tenantId, { transactionId, status: 'APPROVED', reference, amountCents });
      await h.seedOrder(other.tenantId);

      const address = await h.app.listen({ port: 0, host: '127.0.0.1' });
      const controller = new AbortController();
      const response = await fetch(`${address}/api/v1/events`, { headers: { authorization: `Bearer ${t.tokens['viewer']}`, 'last-event-id': '0' }, signal: controller.signal });
      expect(response.status).toBe(200);
      const reader = response.body?.getReader();
      let text = '';
      const decoder = new TextDecoder();
      const deadline = Date.now() + 5000;
      while (reader && Date.now() < deadline && !text.includes('payment.confirmed')) {
        const chunk = await reader.read();
        if (chunk.done) break;
        text += decoder.decode(chunk.value);
      }
      controller.abort();
      expect(text).toContain('event: order.created');
      expect(text).toContain('event: order.status_changed');
      expect(text).toContain('event: payment.confirmed');
      expect(text).toContain(placed.orderNumber);
      expect(text).not.toContain('persona@ejemplo.co');
      expect(text).not.toContain('+573001234567');
      expect(text).not.toContain(other.tenantId);
    });
  });

  describe('seguridad de los registros', () => {
    it('el App Secret y los tokens no aparecen en respuestas del API', async () => {
      const t = await h.newTenant();
      const done = await h.connectChannel(t, { type: 'whatsapp', grant: { externalId: unique('pn') } });
      for (const response of [done.session, done.callback, await channels(t)]) {
        expect(response.raw).not.toContain(h.meta.appSecret);
        expect(response.raw).not.toContain('person_code');
      }
      expect(done.session.body['authorizationUrl']).not.toContain(h.meta.appSecret);
    });
  });
});
