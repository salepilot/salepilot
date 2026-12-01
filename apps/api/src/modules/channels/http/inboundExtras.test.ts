import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type ApiResult, type Harness, type TestTenant } from '../../../testing/harness.js';
import { INBOUND_MEDIA_MAX_BYTES } from '../../../shared/media.js';

type Json = Record<string, unknown>;

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const PDF = Buffer.from('%PDF-1.7\n%contenido');
const OGG = Buffer.concat([Buffer.from('OggS'), Buffer.alloc(32)]);
const MP4 = Buffer.concat([Buffer.alloc(4), Buffer.from('ftypisom'), Buffer.alloc(32)]);
const HTML = Buffer.from('<html><script>alert(1)</script></html>');

describe('canales: adjuntos entrantes, nombre de perfil, marca de lectura y pedido con su conversación (Meta simulado)', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  let seq = 0;
  const unique = (prefix: string): string => `${prefix}_${(seq += 1)}_${Math.random().toString(36).slice(2, 8)}`;
  const items = (response: ApiResult): Json[] => (Array.isArray(response.body['items']) ? response.body['items'].map((item) => Object(item)) : []);
  const whatsapp = async (t: TestTenant): Promise<string> => {
    const externalId = unique('pn');
    const done = await h.connectChannel(t, { type: 'whatsapp', name: 'WhatsApp', grant: { externalId, displayPhone: '+57 300 111 2233' } });
    if (done.channelId === null) throw new Error('El canal no se conectó: ' + done.location);
    return externalId;
  };
  const messenger = async (t: TestTenant): Promise<string> => {
    const externalId = unique('pg');
    const done = await h.connectChannel(t, { type: 'messenger', name: 'Messenger', grant: { externalId } });
    if (done.channelId === null) throw new Error('El canal no se conectó: ' + done.location);
    return externalId;
  };
  const instagram = async (t: TestTenant): Promise<string> => {
    const externalId = unique('ig');
    const done = await h.connectChannel(t, { type: 'instagram', name: 'Instagram', grant: { externalId, parentId: unique('pg'), username: 'mi_tienda' } });
    if (done.channelId === null) throw new Error('El canal no se conectó: ' + done.location);
    return externalId;
  };

  const waEvent = (phoneNumberId: string, messages: Json[]): Json => ({
    object: 'whatsapp_business_account',
    entry: [{ id: 'waba_1', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '573001112233', phone_number_id: phoneNumberId }, contacts: [{ profile: { name: 'Ana Pérez' }, wa_id: '573157778899' }], messages } }] }],
  });
  const waMedia = (id: string, type: string, mediaId: string, extra: Json = {}, from = '573157778899'): Json => ({
    id,
    from,
    timestamp: String(Math.floor(h.clock.now().getTime() / 1000)),
    type,
    [type]: { id: mediaId, ...extra },
  });
  const waText = (id: string, from = '573157778899'): Json => ({ id, from, timestamp: String(Math.floor(h.clock.now().getTime() / 1000)), type: 'text', text: { body: 'Hola' } });
  const pageEvent = (object: 'page' | 'instagram', pageId: string, sender: string, message: Json): Json => ({
    object,
    entry: [{ id: pageId, time: 1, messaging: [{ sender: { id: sender }, recipient: { id: pageId }, timestamp: h.clock.now().getTime(), message }] }],
  });
  const readEvent = (object: 'page' | 'instagram', pageId: string, sender: string, read: Json): Json => ({
    object,
    entry: [{ id: pageId, time: 1, messaging: [{ sender: { id: sender }, recipient: { id: pageId }, timestamp: h.clock.now().getTime(), read }] }],
  });

  // Sin el aviso `bot_paused` del sistema: estos tenants no activaron el bot, así que cada conversación nueva lo trae (B16).
  const messagesOf = (t: TestTenant) => h.mongo.db.collection('messages').find({ tenantId: t.tenantId, type: { $ne: 'bot_paused' } }).sort({ createdAt: 1, _id: 1 }).toArray();
  const conversationsOf = (t: TestTenant) => h.mongo.db.collection('conversations').find({ tenantId: t.tenantId }).sort({ createdAt: 1 }).toArray();
  const mediaKeysOf = (t: TestTenant): string[] => h.files.keys().filter((key) => key.startsWith(`${t.tenantId}/media/`));
  const mediaCalls = (): number => h.meta.calls.filter((call) => call.path.startsWith('/mediafiles/')).length;

  describe('adjuntos entrantes', () => {
    it('WhatsApp: descarga con el token del canal a la carpeta privada, tipo por bytes, y el panel la ve por una dirección temporal', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const phoneId = await whatsapp(t);
      h.meta.media.set('media_png', { bytes: PNG });
      const wamid = unique('wamid');
      expect((await h.metaWebhook(waEvent(phoneId, [waMedia(wamid, 'image', 'media_png', { caption: 'Mira esta foto' })]))).status).toBe(200);

      const [message] = await messagesOf(t);
      expect(message).toMatchObject({ type: 'image', content: 'Mira esta foto', direction: 'inbound' });
      const key = String(message?.['mediaUrl']);
      expect(key).toMatch(new RegExp(`^${t.tenantId}/media/att_[A-Za-z0-9_-]+\\.png$`));
      expect(h.files.get(key)).toMatchObject({ contentType: 'image/png' });
      // Meta recibió el token del canal en las dos llamadas (datos del archivo y descarga).
      const authorizations = h.meta.mediaAuthorizations.map((call) => call.authorization);
      expect(authorizations).toEqual([expect.stringMatching(/^Bearer person_code_/)]);

      const conversationId = String((await conversationsOf(t))[0]?.['_id']);
      const listed = await h.api(t, 'viewer', 'GET', `/conversations/${conversationId}/messages`);
      const view = items(listed)[0];
      expect(view?.['mediaUrl']).toBe(`https://files.test/${key}?presigned=GET&expires=300`);
      // La clave de almacenamiento no sale sola, y otro negocio no ve la conversación.
      expect(JSON.stringify(view)).not.toContain('"mediaUrl":"' + key);
      const other = await h.newTenant();
      expect((await h.api(other, 'owner', 'GET', `/conversations/${conversationId}/messages`)).status).toBe(404);

      // Reintento de Meta con el mismo wamid: no vuelve a descargar ni duplica el archivo.
      const before = mediaCalls();
      await h.metaWebhook(waEvent(phoneId, [waMedia(wamid, 'image', 'media_png')]));
      expect(mediaCalls()).toBe(before);
      expect(mediaKeysOf(t)).toHaveLength(1);
      expect(await messagesOf(t)).toHaveLength(1);
    });

    it('el tipo sale de los bytes: un PDF como documento se guarda; HTML disfrazado de imagen o un PDF como imagen no se guardan, pero el mensaje sí', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const phoneId = await whatsapp(t);
      h.meta.media.set('m_pdf', { bytes: PDF });
      h.meta.media.set('m_html', { bytes: HTML });
      h.meta.media.set('m_pdf_as_image', { bytes: PDF });
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'document', 'm_pdf', { filename: 'factura.pdf' })]));
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'image', 'm_html', { caption: 'foto' })]));
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'image', 'm_pdf_as_image', { caption: 'otra' })]));

      const messages = await messagesOf(t);
      expect(messages).toHaveLength(3);
      expect(messages[0]).toMatchObject({ type: 'document', content: 'factura.pdf' });
      expect(String(messages[0]?.['mediaUrl'])).toMatch(/\.pdf$/);
      expect(messages[1]).toMatchObject({ type: 'image', content: 'foto', mediaUrl: null });
      expect(messages[2]).toMatchObject({ type: 'image', content: 'otra', mediaUrl: null });
      expect(mediaKeysOf(t)).toHaveLength(1);
    });

    it('tope de 16 MB: lo que Meta anuncia como grande no se descarga y lo que miente sobre su tamaño se corta al leerlo; el mensaje se conserva', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const phoneId = await whatsapp(t);
      h.meta.media.set('m_declared', { bytes: PNG, reportedSize: INBOUND_MEDIA_MAX_BYTES + 1 });
      const huge = Buffer.concat([PNG, Buffer.alloc(INBOUND_MEDIA_MAX_BYTES)]);
      h.meta.media.set('m_lying', { bytes: huge, reportedSize: 100 });
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'image', 'm_declared', { caption: 'a' })]));
      expect(mediaCalls()).toBe(0);
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'image', 'm_lying', { caption: 'b' })]));
      expect(mediaCalls()).toBe(1);

      expect((await messagesOf(t)).map((message) => [message['content'], message['mediaUrl']])).toEqual([['a', null], ['b', null]]);
      expect(mediaKeysOf(t)).toHaveLength(0);
    });

    it('un fallo de descarga (Meta caído, archivo que no existe, redirección a otro host) nunca pierde el mensaje ni el no leído', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const phoneId = await whatsapp(t);
      h.meta.media.set('m_down', { bytes: PNG, mode: 'down' });
      h.meta.media.set('m_redirect', { bytes: PNG, mode: 'redirect' });
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'image', 'm_down', { caption: 'caído' })]));
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'image', 'm_redirect', { caption: 'redirigido' })]));
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'image', 'm_no_existe', { caption: 'perdido' })]));
      const messages = await messagesOf(t);
      expect(messages.map((message) => [message['content'], message['mediaUrl']])).toEqual([['caído', null], ['redirigido', null], ['perdido', null]]);
      expect((await conversationsOf(t))[0]).toMatchObject({ unreadCount: 3 });
    });

    it('SSRF: una dirección de archivo que no es de Meta no se visita y el token del canal no viaja a ella', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const phoneId = await whatsapp(t);
      h.meta.media.set('m_ssrf', { bytes: PNG });
      h.meta.mediaUrlOverride.set('m_ssrf', 'https://atacante.example/foto.png');
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'image', 'm_ssrf', { caption: 'x' })]));
      h.meta.mediaUrlOverride.set('m_ssrf', 'http://169.254.169.254/latest/meta-data');
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'image', 'm_ssrf', { caption: 'y' })]));
      expect(mediaCalls()).toBe(0);
      expect((await messagesOf(t)).map((message) => message['mediaUrl'])).toEqual([null, null]);
    });

    it('Messenger e Instagram: la dirección del evento se descarga sin token; una nota de voz en MP4 se acepta como lo que son los bytes', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const page = await messenger(t);
      const igId = await instagram(t);
      h.meta.media.set('foto.png', { bytes: PNG });
      h.meta.media.set('voz.mp4', { bytes: MP4 });
      h.meta.media.set('nota.ogg', { bytes: OGG });
      await h.metaWebhook(pageEvent('page', page, '9001', { mid: unique('mid'), attachments: [{ type: 'image', payload: { url: `${h.meta.url}/cdn/foto.png` } }] }));
      await h.metaWebhook(pageEvent('page', page, '9001', { mid: unique('mid'), attachments: [{ type: 'audio', payload: { url: `${h.meta.url}/cdn/voz.mp4` } }] }));
      await h.metaWebhook(pageEvent('instagram', igId, '7001', { mid: unique('mid'), attachments: [{ type: 'audio', payload: { url: `${h.meta.url}/cdn/nota.ogg` } }] }));
      // Dirección ajena: no se visita.
      await h.metaWebhook(pageEvent('page', page, '9001', { mid: unique('mid'), attachments: [{ type: 'image', payload: { url: 'https://atacante.example/foto.png' } }] }));

      const messages = await messagesOf(t);
      expect(messages.map((message) => [message['type'], String(message['mediaUrl']).split('.').pop()])).toEqual([
        ['image', 'png'],
        ['video', 'mp4'],
        ['audio', 'ogg'],
        ['image', 'null'],
      ]);
      expect(h.meta.mediaAuthorizations.every((call) => call.authorization === null)).toBe(true);
    });

    it('los adjuntos viven 90 días como los mensajes: el trabajo borra los vencidos y no toca los vigentes ni los archivos de otros módulos', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const phoneId = await whatsapp(t);
      h.meta.media.set('m_old', { bytes: PNG });
      h.meta.media.set('m_new', { bytes: PNG });
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'image', 'm_old')]));
      await h.metaWebhook(waEvent(phoneId, [waMedia(unique('w'), 'image', 'm_new')]));
      const [oldKey, newKey] = mediaKeysOf(t);
      if (oldKey === undefined || newKey === undefined) throw new Error('Faltan los adjuntos de prueba.');
      const catalogKey = `${t.tenantId}/catalog/img_viva.png`;
      await h.files.put(catalogKey, PNG, 'image/png');
      const longAgo = new Date(h.clock.now().getTime() - 91 * 86_400_000);
      h.files.touch(oldKey, longAgo);
      h.files.touch(catalogKey, longAgo);

      const ran = await h.runJob('conversations-expire-media');
      expect(ran.status).toBe(200);
      expect(h.files.get(oldKey)).toBeUndefined();
      expect(h.files.get(newKey)).toBeDefined();
      expect(h.files.get(catalogKey)).toBeDefined();
    });
  });

  describe('nombre de perfil de Messenger e Instagram', () => {
    const profileCalls = (personId: string): number => h.meta.calls.filter((call) => call.path === `/${personId}`).length;

    it('lo pide una sola vez, al crear el contacto: los mensajes siguientes no vuelven a llamar a Meta', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const page = await messenger(t);
      const person = unique('psid');
      h.meta.profiles.set(person, { name: '  Laura   Gómez\u0007 ' });
      await h.metaWebhook(pageEvent('page', page, person, { mid: unique('mid'), text: 'Hola' }));
      await h.metaWebhook(pageEvent('page', page, person, { mid: unique('mid'), text: 'Sigo aquí' }));
      expect(profileCalls(person)).toBe(1);
      expect((await conversationsOf(t))[0]).toMatchObject({ contactName: 'Laura Gómez', contactPhone: `fb:${person}` });
      // El token solo viaja en la cabecera.
      expect(h.meta.calls.filter((call) => call.path === `/${person}`).every((call) => /^Bearer page_code_/.test(call.authorization ?? ''))).toBe(true);
    });

    it('Instagram usa el nombre o, si no hay, el usuario; si Meta falla queda el nombre genérico y el mensaje se guarda igual', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const igId = await instagram(t);
      const page = await messenger(t);
      const named = unique('ig');
      const userOnly = unique('ig');
      const broken = unique('ig');
      const unknown = unique('psid');
      h.meta.profiles.set(named, { name: 'Camila Ríos', username: 'cami' });
      h.meta.profiles.set(userOnly, { username: 'solo_usuario' });
      h.meta.profiles.set(broken, null);
      await h.metaWebhook(pageEvent('instagram', igId, named, { mid: unique('mid'), text: 'a' }));
      await h.metaWebhook(pageEvent('instagram', igId, userOnly, { mid: unique('mid'), text: 'b' }));
      await h.metaWebhook(pageEvent('instagram', igId, broken, { mid: unique('mid'), text: 'c' }));
      await h.metaWebhook(pageEvent('page', page, unknown, { mid: unique('mid'), text: 'd' }));
      const names = Object.fromEntries((await conversationsOf(t)).map((conversation) => [String(conversation['contactPhone']), conversation['contactName']]));
      expect(names).toEqual({
        [`ig:${named}`]: 'Camila Ríos',
        [`ig:${userOnly}`]: 'solo_usuario',
        [`ig:${broken}`]: 'Cliente de Instagram',
        [`fb:${unknown}`]: 'Cliente de Messenger',
      });
      expect(await messagesOf(t)).toHaveLength(4);
    });

    it('un canal pausado no se consulta: el contacto nace con el nombre genérico', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const page = await messenger(t);
      const channelId = String(items(await h.api(t, 'owner', 'GET', '/channels'))[0]?.['id']);
      await h.api(t, 'owner', 'PATCH', `/channels/${channelId}`, { status: 'disconnected' });
      const person = unique('psid');
      h.meta.profiles.set(person, { name: 'No debería leerse' });
      await h.metaWebhook(pageEvent('page', page, person, { mid: unique('mid'), text: 'Hola' }));
      expect(profileCalls(person)).toBe(0);
      expect((await conversationsOf(t))[0]).toMatchObject({ contactName: 'Cliente de Messenger' });
    });
  });

  describe('marca de lectura de Messenger e Instagram', () => {
    const reply = (t: TestTenant, conversationId: string, text: string) => h.api(t, 'agent', 'POST', `/conversations/${conversationId}/messages`, { text });
    const stored = async (id: unknown) => h.docById('messages', String(id));

    it('el watermark marca como leído lo enviado hasta esa hora, solo de esa persona, sin tocar lo que llegó después ni lo fallido', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const page = await messenger(t);
      await h.metaWebhook(pageEvent('page', page, '9001', { mid: unique('mid'), text: 'Hola' }));
      await h.metaWebhook(pageEvent('page', page, '9002', { mid: unique('mid'), text: 'Hola yo' }));
      const [one, two] = await conversationsOf(t);
      const first = await reply(t, String(one?.['_id']), 'Primero');
      const other = await reply(t, String(two?.['_id']), 'Para otra persona');
      h.meta.sendMode = { rejectWithCode: 100 };
      const failed = await reply(t, String(one?.['_id']), 'Este falla');
      h.meta.sendMode = 'ok';
      expect(failed.body).toMatchObject({ deliveryStatus: 'failed' });
      const watermark = h.clock.now().getTime();
      h.clock.advanceMinutes(1);
      const later = await reply(t, String(one?.['_id']), 'Después');

      expect((await h.metaWebhook(readEvent('page', page, '9001', { watermark }))).status).toBe(200);
      expect((await stored(first.body['id']))?.['deliveryStatus']).toBe('read');
      expect((await stored(failed.body['id']))?.['deliveryStatus']).toBe('failed');
      expect((await stored(later.body['id']))?.['deliveryStatus']).toBe('sent');
      expect((await stored(other.body['id']))?.['deliveryStatus']).toBe('sent');

      // Repetir o recibir un watermark más viejo no cambia nada; uno más nuevo marca lo que faltaba.
      await h.metaWebhook(readEvent('page', page, '9001', { watermark }));
      expect((await stored(later.body['id']))?.['deliveryStatus']).toBe('sent');
      await h.metaWebhook(readEvent('page', page, '9001', { watermark: watermark + 120_000 }));
      expect((await stored(later.body['id']))?.['deliveryStatus']).toBe('read');
      expect((await stored(other.body['id']))?.['deliveryStatus']).toBe('sent');
    });

    it('Instagram: read.mid marca ese mensaje y los anteriores; un canal ajeno o un mid desconocido responden 200 sin cambiar nada', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const igId = await instagram(t);
      await h.metaWebhook(pageEvent('instagram', igId, '7001', { mid: unique('mid'), text: 'Hola' }));
      const conversationId = String((await conversationsOf(t))[0]?.['_id']);
      const first = await reply(t, conversationId, 'Uno');
      h.clock.advanceMinutes(1);
      const second = await reply(t, conversationId, 'Dos');
      h.clock.advanceMinutes(1);
      const third = await reply(t, conversationId, 'Tres');
      const midOf = async (message: ApiResult) => String((await stored(message.body['id']))?.['providerMessageId']);

      expect((await h.metaWebhook(readEvent('instagram', igId, '7001', { mid: 'mid.desconocido' }))).status).toBe(200);
      expect((await stored(first.body['id']))?.['deliveryStatus']).toBe('sent');
      expect((await h.metaWebhook(readEvent('instagram', unique('ig'), '7001', { mid: await midOf(second) }))).status).toBe(200);
      expect((await stored(first.body['id']))?.['deliveryStatus']).toBe('sent');

      await h.metaWebhook(readEvent('instagram', igId, '7001', { mid: await midOf(second) }));
      expect((await stored(first.body['id']))?.['deliveryStatus']).toBe('read');
      expect((await stored(second.body['id']))?.['deliveryStatus']).toBe('read');
      expect((await stored(third.body['id']))?.['deliveryStatus']).toBe('sent');
    });

    it('un evento de lectura con firma inválida responde 401 y no cambia nada', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const page = await messenger(t);
      await h.metaWebhook(pageEvent('page', page, '9001', { mid: unique('mid'), text: 'Hola' }));
      const sent = await reply(t, String((await conversationsOf(t))[0]?.['_id']), 'Hola de vuelta');
      const forged = await h.metaWebhook(readEvent('page', page, '9001', { watermark: h.clock.now().getTime() }), { signature: 'sha256=' + '0'.repeat(64) });
      expect(forged.status).toBe(401);
      expect((await stored(sent.body['id']))?.['deliveryStatus']).toBe('sent');
    });
  });

  describe('pedido con su conversación de origen', () => {
    const buyer = '+573157778899';
    const orderDoc = async (orderId: string) => h.docById('orders', orderId);

    it('un pedido del contacto de una conversación abierta nace atado a ella y deja su aviso en el hilo', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const phoneId = await whatsapp(t);
      const store = await h.newStore(t);
      await h.metaWebhook(waEvent(phoneId, [waText(unique('w'))]));
      const conversationId = String((await conversationsOf(t))[0]?.['_id']);

      const placed = await h.placeOrder(store, { phone: buyer });
      expect((await orderDoc(placed.orderId))?.['conversationId']).toBe(conversationId);
      const notices = (await messagesOf(t)).filter((message) => message['type'] === 'order_event');
      expect(notices.map((message) => message['conversationId'])).toEqual([conversationId]);
      expect(notices[0]?.['content']).toContain(placed.orderNumber);
      const order = await h.api(t, 'owner', 'GET', `/orders/${placed.orderId}`);
      expect(order.body['conversationId']).toBe(conversationId);
    });

    it('sin conversación, con la conversación cerrada, vencida (más de 7 días) o de otro negocio, el pedido nace sin conversación y la compra funciona', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const phoneId = await whatsapp(t);
      const store = await h.newStore(t, { stock: 20 });

      const without = await h.placeOrder(store, { phone: buyer });
      expect((await orderDoc(without.orderId))?.['conversationId']).toBeNull();

      await h.metaWebhook(waEvent(phoneId, [waText(unique('w'))]));
      const conversationId = String((await conversationsOf(t))[0]?.['_id']);
      expect((await h.api(t, 'owner', 'POST', `/conversations/${conversationId}/close`)).status).toBe(200);
      const closed = await h.placeOrder(store, { phone: buyer });
      expect((await orderDoc(closed.orderId))?.['conversationId']).toBeNull();

      // Otro negocio con una conversación del mismo teléfono no se mezcla.
      const rival = await h.newTenant();
      const rivalPhone = await whatsapp(rival);
      await h.metaWebhook(waEvent(rivalPhone, [waText(unique('w'))]));
      const stillNone = await h.placeOrder(store, { phone: buyer });
      expect((await orderDoc(stillNone.orderId))?.['conversationId']).toBeNull();

      // Una conversación abierta pero sin actividad hace más de 7 días tampoco cuenta.
      await h.metaWebhook(waEvent(phoneId, [waText(unique('w'))]));
      h.clock.advanceMinutes(8 * 24 * 60);
      const stale = await h.placeOrder(store, { phone: buyer });
      expect((await orderDoc(stale.orderId))?.['conversationId']).toBeNull();
    });
  });
});
