import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type ApiResult, type Harness, type TestTenant } from '../../../testing/harness.js';
import { newId } from '../../../shared/ids.js';
import { BOT_VERSIONS_LIMIT } from '../domain/rules.js';

type Json = Record<string, unknown>;

describe('bot: configuración, borrador, publicación, versiones, estado y métricas (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const items = (response: ApiResult): Json[] => (Array.isArray(response.body['items']) ? response.body['items'].map((item) => Object(item)) : []);
  const fieldsOf = (response: ApiResult): string[] => {
    const fields = Object(response.body['details'])['fields'];
    return Array.isArray(fields) ? fields.map((entry) => String(Object(entry)['field'])) : [];
  };
  const draftState = (t: TestTenant) => h.api(t, 'owner', 'GET', '/bot-config/draft');
  const draftOf = (state: ApiResult): Json => Object(state.body['draft']);
  /** Cuerpo para guardar: el borrador actual con cambios. */
  const withChanges = (state: ApiResult, changes: Json): Json => ({ version: state.body['version'], config: { ...draftOf(state), ...changes } });
  const save = async (t: TestTenant, changes: Json) => h.api(t, 'owner', 'PATCH', '/bot-config/draft', withChanges(await draftState(t), changes));
  const publish = (t: TestTenant) => h.api(t, 'owner', 'POST', '/bot-config/publish');

  describe('configuración inicial y permisos', () => {
    it('un negocio nuevo tiene una configuración inicial publicada y un borrador igual, y el bot en pausa', async () => {
      const t = await h.newTenant();
      const published = await h.api(t, 'viewer', 'GET', '/bot-config');
      expect(published.status).toBe(200);
      expect(published.body).toMatchObject({ version: 1, etag: 'v1', tone: 'cercano', language: 'es-CO', autoHandoffEnabled: true, maxDiscountPercentage: 0, callbackEnabled: false });
      expect(published.body['businessHours']).toMatchObject({ enabled: false, timezone: 'America/Bogota' });
      const state = await draftState(t);
      expect(state.body).toMatchObject({ version: 1, hasUnpublished: false });
      expect(Object(state.body['published'])['botName']).toBe(draftOf(state)['botName']);
      expect((await h.api(t, 'agent', 'GET', '/bot/status')).body).toMatchObject({ status: 'paused' });
      expect((await h.api(t, 'viewer', 'GET', '/bot-config/draft')).status).toBe(200);
    });

    it('solo owner y admin escriben o ven versiones; agent y viewer leen la configuración y el estado', async () => {
      const t = await h.newTenant();
      const state = await draftState(t);
      for (const role of ['agent', 'viewer'] as const) {
        expect((await h.api(t, role, 'PATCH', '/bot-config/draft', withChanges(state, { botName: 'X' }))).status, role).toBe(403);
        expect((await h.api(t, role, 'POST', '/bot-config/publish')).status, role).toBe(403);
        expect((await h.api(t, role, 'GET', '/bot-config/versions')).status, role).toBe(403);
        expect((await h.api(t, role, 'PUT', '/bot/status', { status: 'active' })).status, role).toBe(403);
        expect((await h.api(t, role, 'PUT', '/bot-config', { ...draftOf(state) })).status, role).toBe(403);
        expect((await h.api(t, role, 'POST', '/bot-config/suggestions', { prompt: 'amable' })).status, role).toBe(403);
        expect((await h.api(t, role, 'GET', '/bot-config')).status, role).toBe(200);
        expect((await h.api(t, role, 'GET', '/bot/metrics')).status, role).toBe(200);
      }
      expect((await h.call('GET', '/bot-config')).status).toBe(401);
      expect((await h.api(t, 'admin', 'PATCH', '/bot-config/draft', withChanges(state, { botName: 'Admin' }))).status).toBe(200);
    });

    it('cada negocio ve solo lo suyo', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      await save(a, { botName: 'Bot de A' });
      await publish(a);
      expect((await h.api(b, 'owner', 'GET', '/bot-config')).body['botName']).not.toBe('Bot de A');
      expect(items(await h.api(b, 'owner', 'GET', '/bot-config/versions'))).toHaveLength(0);
      expect(items(await h.api(a, 'owner', 'GET', '/bot-config/versions'))).toHaveLength(1);
    });
  });

  describe('borrador', () => {
    it('guarda solo el borrador: lo publicado no cambia, hay cambios sin publicar y la versión sube', async () => {
      const t = await h.newTenant();
      const saved = await save(t, { botName: 'Bot de ensayo', tone: 'formal' });
      expect(saved.status).toBe(200);
      expect(saved.body).toMatchObject({ version: 2, hasUnpublished: true });
      expect(draftOf(saved)).toMatchObject({ botName: 'Bot de ensayo', tone: 'formal', version: 2, etag: 'v2' });
      expect(Object(saved.body['published'])['botName']).not.toBe('Bot de ensayo');
      expect((await h.api(t, 'viewer', 'GET', '/bot-config')).body['botName']).not.toBe('Bot de ensayo');
    });

    it('control de versión: guardar con una versión vieja responde 409 y no cambia nada', async () => {
      const t = await h.newTenant();
      const state = await draftState(t);
      expect((await h.api(t, 'owner', 'PATCH', '/bot-config/draft', withChanges(state, { botName: 'Primero' }))).status).toBe(200);
      const stale = await h.api(t, 'admin', 'PATCH', '/bot-config/draft', withChanges(state, { botName: 'Segundo' }));
      expect([stale.status, stale.body['code']]).toEqual([409, 'version_conflict']);
      expect(draftOf(await draftState(t))['botName']).toBe('Primero');
    });

    it('un borrador puede estar a medias, pero no ser inválido: 422 con la ruta de cada campo', async () => {
      const t = await h.newTenant();
      expect((await save(t, { welcomeMessage: '', handoffMessage: '' })).status).toBe(200);
      const state = await draftState(t);
      const bad = await h.api(t, 'owner', 'PATCH', '/bot-config/draft', withChanges(state, {
        botName: '   ',
        language: 'español colombiano',
        welcomeMessage: 'x'.repeat(501),
        businessHours: { enabled: true, timezone: 'Marte/Olympus', schedule: [{ dayOfWeek: 1, startTime: '18:00', endTime: '08:00' }, { dayOfWeek: 2, startTime: '08:00', endTime: '12:00' }, { dayOfWeek: 2, startTime: '11:00', endTime: '14:00' }], exceptions: [{ id: 'e1', date: '2026-12-24', closed: false, startTime: '09:00', endTime: '08:00', label: null }, { id: 'e1', date: '2026-12-24', closed: true, startTime: null, endTime: null, label: null }] },
        quickReplies: [{ id: 'q1', shortcut: '/Envio', text: 'hola' }, { id: 'q2', shortcut: '/con espacio', text: 'x' }, { id: 'q3', shortcut: '/ok', text: 'a' }, { id: 'q4', shortcut: '/ok', text: 'b' }],
        whatsappTemplates: [{ id: 't1', name: 'Pedido Listo', content: '', category: 'OTRA', status: 'approved' }],
      }));
      expect(bad.status).toBe(422);
      expect(bad.body['code']).toBe('validation_failed');
      expect(fieldsOf(bad)).toEqual(expect.arrayContaining([
        'botName',
        'language',
        'welcomeMessage',
        'businessHours.timezone',
        'businessHours.schedule[0]',
        'businessHours.schedule[2]',
        'businessHours.exceptions[0].endTime',
        'businessHours.exceptions[1].date',
        'businessHours.exceptions[1].id',
        'quickReplies[0].shortcut',
        'quickReplies[1].shortcut',
        'quickReplies[3].shortcut',
        'whatsappTemplates[0].name',
        'whatsappTemplates[0].content',
        'whatsappTemplates[0].category',
      ]));
      // Nada se guardó.
      expect(draftOf(await draftState(t))['botName']).not.toBe('');
    });

    it('limpia y ordena lo que llega: palabras en minúsculas y sin repetir, textos sin caracteres de control y días cerrados sin horas', async () => {
      const t = await h.newTenant();
      const saved = await save(t, {
        botName: '  Asistente\u0007 Nova  ',
        handoffTriggers: ['Humano', 'humano', ' ASESOR ', ''],
        forbiddenTopics: ['Política', 'política', 'Religión'],
        businessHours: { enabled: true, timezone: 'America/Bogota', schedule: [{ dayOfWeek: 1, startTime: '08:00', endTime: '18:00' }], exceptions: [{ id: 'exc_1', date: '2026-12-24', closed: true, startTime: '08:00', endTime: '12:00', label: '  Nochebuena ' }] },
      });
      expect(saved.status).toBe(200);
      const draft = draftOf(saved);
      expect(draft).toMatchObject({ botName: 'Asistente Nova', handoffTriggers: ['humano', 'asesor'], forbiddenTopics: ['Política', 'Religión'] });
      expect(Object(draft['businessHours'])['exceptions']).toEqual([{ id: 'exc_1', date: '2026-12-24', closed: true, startTime: null, endTime: null, label: 'Nochebuena' }]);
    });

    it('el estado de una plantilla de WhatsApp lo decide el servidor: una nueva queda pending aunque llegue approved, y una conocida conserva el suyo', async () => {
      const t = await h.newTenant();
      const created = await save(t, { whatsappTemplates: [{ id: 'tmpl_1', name: 'pedido_confirmado', content: 'Tu pedido fue confirmado.', category: 'utility', status: 'approved' }] });
      expect(created.status).toBe(200);
      expect(draftOf(created)['whatsappTemplates']).toEqual([{ id: 'tmpl_1', name: 'pedido_confirmado', content: 'Tu pedido fue confirmado.', category: 'UTILITY', status: 'pending' }]);
      // Meta la aprueba (el sistema lo marca): editar el texto no cambia el estado que ya tenía.
      await h.mongo.db.collection('bot_configs').updateOne({ _id: t.tenantId as never }, { $set: { 'draft.whatsappTemplates.0.status': 'approved' } });
      const edited = await save(t, { whatsappTemplates: [{ id: 'tmpl_1', name: 'pedido_confirmado', content: 'Tu pedido fue confirmado. ¡Gracias!', category: 'UTILITY', status: 'rejected' }] });
      expect(Object(Object(draftOf(edited)['whatsappTemplates'])[0])).toMatchObject({ status: 'approved', content: 'Tu pedido fue confirmado. ¡Gracias!' });
    });
  });

  describe('publicación y versiones', () => {
    it('publica el borrador: lo publicado pasa a ser el borrador, queda una versión actual y no hay cambios sin publicar', async () => {
      const t = await h.newTenant({ users: true });
      await save(t, { botName: 'Bot publicado', tone: 'neutro' });
      const published = await publish(t);
      expect(published.status).toBe(200);
      expect(published.body).toMatchObject({ hasUnpublished: false });
      expect(Object(published.body['published'])).toMatchObject({ botName: 'Bot publicado', tone: 'neutro', version: 2, etag: 'v2' });
      expect((await h.api(t, 'agent', 'GET', '/bot-config')).body).toMatchObject({ botName: 'Bot publicado', version: 2 });
      const versions = items(await h.api(t, 'owner', 'GET', '/bot-config/versions'));
      expect(versions).toEqual([expect.objectContaining({ isCurrent: true, publishedByName: 'Persona owner' })]);
    });

    it('publicar exige lo completo: un borrador a medias se guarda pero no se publica, con la ruta de lo que falta, y lo publicado no cambia', async () => {
      const t = await h.newTenant();
      await save(t, {
        welcomeMessage: '',
        handoffTriggers: [],
        businessHours: { enabled: true, timezone: 'America/Bogota', schedule: [], exceptions: [] },
        outsideHoursMessage: '',
        handoffHours: { enabled: false, timezone: 'America/Bogota', schedule: [], exceptions: [], channels: [] },
        callbackEnabled: true,
      });
      const blocked = await publish(t);
      expect(blocked.status).toBe(422);
      expect(fieldsOf(blocked)).toEqual(expect.arrayContaining(['welcomeMessage', 'handoffTriggers', 'businessHours.schedule', 'outsideHoursMessage', 'callbackEnabled']));
      expect((await h.api(t, 'owner', 'GET', '/bot-config')).body['welcomeMessage']).not.toBe('');
      expect(items(await h.api(t, 'owner', 'GET', '/bot-config/versions'))).toHaveLength(0);

      await save(t, { welcomeMessage: 'Hola', handoffTriggers: ['humano'], businessHours: { enabled: true, timezone: 'America/Bogota', schedule: [{ dayOfWeek: 1, startTime: '08:00', endTime: '18:00' }], exceptions: [] }, outsideHoursMessage: 'Volvemos pronto', callbackEnabled: false });
      expect((await publish(t)).status).toBe(200);
    });

    it('conserva las últimas 10 versiones y marca la actual', async () => {
      const t = await h.newTenant();
      for (let round = 1; round <= BOT_VERSIONS_LIMIT + 2; round += 1) {
        await save(t, { botName: `Versión ${round}` });
        h.clock.advanceMinutes(1);
        expect((await publish(t)).status).toBe(200);
      }
      const versions = items(await h.api(t, 'owner', 'GET', '/bot-config/versions'));
      expect(versions).toHaveLength(BOT_VERSIONS_LIMIT);
      expect(versions.filter((version) => version['isCurrent'] === true)).toHaveLength(1);
      expect(versions[0]?.['isCurrent']).toBe(true);
      expect(await h.mongo.db.collection('bot_config_versions').countDocuments({ tenantId: t.tenantId })).toBe(BOT_VERSIONS_LIMIT);
    });

    it('restaurar una versión reemplaza el borrador sin publicar; una versión inexistente o de otro negocio es 404 y una versión vieja del borrador, 409', async () => {
      const t = await h.newTenant();
      await save(t, { botName: 'Primera' });
      await publish(t);
      const first = items(await h.api(t, 'owner', 'GET', '/bot-config/versions'))[0];
      h.clock.advanceMinutes(1);
      await save(t, { botName: 'Segunda' });
      await publish(t);
      const state = await draftState(t);
      const restored = await h.api(t, 'owner', 'POST', `/bot-config/versions/${String(first?.['id'])}/restore`, { version: state.body['version'] });
      expect(restored.status).toBe(200);
      expect(restored.body).toMatchObject({ hasUnpublished: true });
      expect(draftOf(restored)['botName']).toBe('Primera');
      expect(Object(restored.body['published'])['botName']).toBe('Segunda');
      expect((await h.api(t, 'viewer', 'GET', '/bot-config')).body['botName']).toBe('Segunda');

      const missing = await h.api(t, 'owner', 'POST', `/bot-config/versions/${newId('bcv')}/restore`, { version: restored.body['version'] });
      expect(missing.status).toBe(404);
      const rival = await h.newTenant();
      expect((await h.api(rival, 'owner', 'POST', `/bot-config/versions/${String(first?.['id'])}/restore`, { version: 1 })).status).toBe(404);
      const stale = await h.api(t, 'owner', 'POST', `/bot-config/versions/${String(first?.['id'])}/restore`, { version: state.body['version'] });
      expect([stale.status, stale.body['code']]).toEqual([409, 'version_conflict']);
    });
  });

  describe('PUT /bot-config (guardar y publicar de una vez)', () => {
    it('con If-Match publica y devuelve el ETag nuevo; con una versión vieja responde 409; sin cabecera aplica; una cabecera ilegible es 422', async () => {
      const t = await h.newTenant();
      const current = (await h.api(t, 'owner', 'GET', '/bot-config')).body;
      expect(current['version']).toBe(1);
      const ok = await h.api(t, 'owner', 'PUT', '/bot-config', { ...current, botName: 'Directo' }, { 'if-match': 'v1' });
      expect(ok.status).toBe(200);
      expect(ok.headers['etag']).toBe('"v2"');
      expect(ok.body).toMatchObject({ botName: 'Directo', version: 2, etag: 'v2' });
      const state = await draftState(t);
      expect(state.body).toMatchObject({ hasUnpublished: false });
      expect(draftOf(state)['botName']).toBe('Directo');
      expect(items(await h.api(t, 'owner', 'GET', '/bot-config/versions'))).toHaveLength(1);

      const stale = await h.api(t, 'admin', 'PUT', '/bot-config', { ...current, botName: 'Viejo' }, { 'if-match': '"v1"' });
      expect([stale.status, stale.body['code']]).toEqual([409, 'version_conflict']);
      expect((await h.api(t, 'viewer', 'GET', '/bot-config')).body['botName']).toBe('Directo');

      const open = await h.api(t, 'admin', 'PUT', '/bot-config', { ...current, botName: 'Sin control' });
      expect(open.status).toBe(200);
      expect(open.body).toMatchObject({ botName: 'Sin control', version: 3 });
      expect((await h.api(t, 'admin', 'PUT', '/bot-config', { ...current, botName: 'Raro' }, { 'if-match': 'tres' })).status).toBe(422);
    });

    it('valida igual que publicar: una configuración incompleta o inválida responde 422 y no cambia nada', async () => {
      const t = await h.newTenant();
      const current = (await h.api(t, 'owner', 'GET', '/bot-config')).body;
      const incomplete = await h.api(t, 'owner', 'PUT', '/bot-config', { ...current, welcomeMessage: '' });
      expect(incomplete.status).toBe(422);
      expect(fieldsOf(incomplete)).toContain('welcomeMessage');
      const invalid = await h.api(t, 'owner', 'PUT', '/bot-config', { ...current, quickReplies: [{ id: 'q', shortcut: '/MAYUS Y ESPACIOS', text: 'x' }] });
      expect(fieldsOf(invalid)).toContain('quickReplies[0].shortcut');
      expect((await h.api(t, 'viewer', 'GET', '/bot-config')).body['version']).toBe(1);
    });
  });

  describe('recorrido de ayuda y sugerencias', () => {
    it('el recorrido es por persona y el servidor lo recuerda', async () => {
      const t = await h.newTenant();
      expect((await h.api(t, 'owner', 'GET', '/bot-config/guidance')).body).toEqual({ tourCompleted: false });
      expect((await h.api(t, 'owner', 'PUT', '/bot-config/guidance', { tourCompleted: true })).body).toEqual({ tourCompleted: true });
      expect((await h.api(t, 'owner', 'GET', '/bot-config/guidance')).body).toEqual({ tourCompleted: true });
      expect((await h.api(t, 'admin', 'GET', '/bot-config/guidance')).body).toEqual({ tourCompleted: false });
      expect((await h.api(t, 'owner', 'PUT', '/bot-config/guidance', { tourCompleted: false })).body).toEqual({ tourCompleted: false });
      expect((await h.api(t, 'agent', 'GET', '/bot-config/guidance')).status).toBe(403);
    });

    it('propone hasta 3 estilos solo de tono y mensajes, sin guardar nada ni tocar políticas, descuentos ni límites', async () => {
      const t = await h.newTenant();
      const close = await h.api(t, 'owner', 'POST', '/bot-config/suggestions', { prompt: 'Un bot cercano y amable para una tienda de ropa' });
      expect(close.status).toBe(200);
      expect(items(close).map((item) => item['id'])).toContain('sug_close');
      const fallback = await h.api(t, 'owner', 'POST', '/bot-config/suggestions', { prompt: 'zzz qqq' });
      expect(items(fallback).length).toBeGreaterThanOrEqual(1);
      expect(items(fallback).length).toBeLessThanOrEqual(3);
      const allowed = new Set(['tone', 'welcomeMessage', 'handoffMessage', 'outsideHoursMessage', 'outsideHandoffMessage']);
      for (const suggestion of [...items(close), ...items(fallback)]) {
        for (const key of Object.keys(Object(suggestion['values']))) expect(allowed.has(key), key).toBe(true);
      }
      expect((await h.api(t, 'owner', 'POST', '/bot-config/suggestions', { prompt: '   ' })).status).toBe(422);
      expect((await h.api(t, 'owner', 'POST', '/bot-config/suggestions', { prompt: 'x'.repeat(301) })).status).toBe(422);
      expect(draftOf(await draftState(t))['welcomeMessage']).not.toBe(items(close)[0] && Object(items(close)[0]?.['values'])['welcomeMessage']);
    });
  });

  describe('estado del bot y su efecto en las conversaciones', () => {
    const inbound = async (t: TestTenant, phoneId: string) => {
      h.clock.advanceMinutes(1);
      await h.metaWebhook({
        object: 'whatsapp_business_account',
        entry: [{ id: 'waba_1', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '573001112233', phone_number_id: phoneId }, contacts: [{ profile: { name: 'Ana' }, wa_id: '573157778899' }], messages: [{ id: newId('wamid'), from: '573157778899', timestamp: String(Math.floor(h.clock.now().getTime() / 1000)), type: 'text', text: { body: 'Hola' } }] } }] }],
      });
      const conversation = (await h.mongo.db.collection('conversations').find({ tenantId: t.tenantId }).sort({ createdAt: -1 }).limit(1).toArray())[0];
      return conversation;
    };
    const connect = async (t: TestTenant): Promise<string> => {
      const externalId = newId('pn');
      const done = await h.connectChannel(t, { type: 'whatsapp', grant: { externalId } });
      if (done.channelId === null) throw new Error('No se conectó el canal de prueba.');
      return externalId;
    };

    it('owner y admin pausan o reanudan; repetir el estado no mueve su fecha; un valor inválido se rechaza', async () => {
      const t = await h.newTenant();
      const first = await h.api(t, 'owner', 'PUT', '/bot/status', { status: 'active' });
      expect(first.body).toMatchObject({ status: 'active' });
      h.clock.advanceMinutes(5);
      const again = await h.api(t, 'admin', 'PUT', '/bot/status', { status: 'active' });
      expect(again.body['updatedAt']).toBe(first.body['updatedAt']);
      const paused = await h.api(t, 'admin', 'PUT', '/bot/status', { status: 'paused' });
      expect(paused.body).toMatchObject({ status: 'paused' });
      expect(paused.body['updatedAt']).not.toBe(first.body['updatedAt']);
      expect((await h.api(t, 'viewer', 'GET', '/bot/status')).body).toMatchObject({ status: 'paused' });
      expect([400, 422]).toContain((await h.api(t, 'owner', 'PUT', '/bot/status', { status: 'dormido' })).status);
    });

    it('la conversación nace atendida por el bot solo si el negocio lo tiene activo y hay quien responda; si no, espera a una persona', async () => {
      h.meta.reset();
      const t = await h.newTenant();
      const phoneId = await connect(t);
      // Activo pero sin quien responda (hasta B16): ningún mensaje queda sin atender.
      h.setBotResponder(false);
      await h.api(t, 'owner', 'PUT', '/bot/status', { status: 'active' });
      expect((await inbound(t, phoneId))?.['status']).toBe('waiting_agent');
      await h.api(t, 'owner', 'POST', `/conversations/${String((await h.mongo.db.collection('conversations').findOne({ tenantId: t.tenantId }))?.['_id'])}/close`);

      h.setBotResponder(true);
      try {
        expect((await inbound(t, phoneId))?.['status']).toBe('bot_active');
        await h.mongo.db.collection('conversations').updateMany({ tenantId: t.tenantId }, { $set: { status: 'closed' } });
        await h.api(t, 'owner', 'PUT', '/bot/status', { status: 'paused' });
        expect((await inbound(t, phoneId))?.['status']).toBe('waiting_agent');
      } finally {
        h.setBotResponder(false);
      }
    });
  });

  describe('métricas del bot', () => {
    const message = (t: TestTenant, conversationId: string, author: 'customer' | 'bot' | 'agent', at: Date) => {
      const id = newId('msg');
      return h.insertDoc('messages', {
        _id: id,
        id,
        tenantId: t.tenantId,
        conversationId,
        direction: author === 'customer' ? 'inbound' : 'outbound',
        author,
        type: 'text',
        content: 'texto',
        mediaUrl: null,
        deliveryStatus: author === 'customer' ? null : 'sent',
        failureCode: null,
        providerMessageId: null,
        createdAt: at,
      });
    };
    const ago = (days: number, seconds = 0): Date => new Date(h.clock.now().getTime() - days * 86_400_000 + seconds * 1000);

    it('sin actividad todo es cero; con actividad cuenta atendidas, traspasos, resolución y primera respuesta, por periodo y por negocio', async () => {
      const t = await h.newTenant();
      const empty = await h.api(t, 'viewer', 'GET', '/bot/metrics');
      expect(empty.body).toEqual({ range: '7d', conversationsHandled: 0, handoffs: 0, resolutionRate: 0, avgResponseSeconds: 0 });

      // A: el bot resuelve en 10 s (con un traspaso DIFERIDO: sigue con el bot, no cuenta como traspasada). B: el bot responde en 30 s y queda
      // registrado un traspaso. C: solo escribió el cliente. D: hace 20 días, el bot responde en 50 s. E: de otro negocio.
      // Desde B16 «traspasada» se lee del registro de traspasos de la conversación, no de que haya escrito una persona.
      const handoff = (conversationId: string, owner: TestTenant, deferred: boolean) =>
        h.insertDoc('conversations', { _id: conversationId, tenantId: owner.tenantId, handoffReason: 'keyword', handoffRequestedAt: ago(1), handoffDeferred: deferred });
      await handoff('cnv_a', t, true);
      await handoff('cnv_b', t, false);
      await message(t, 'cnv_a', 'customer', ago(1));
      await message(t, 'cnv_a', 'bot', ago(1, 10));
      await message(t, 'cnv_b', 'customer', ago(2));
      await message(t, 'cnv_b', 'bot', ago(2, 30));
      await message(t, 'cnv_b', 'agent', ago(2, 90));
      await message(t, 'cnv_c', 'customer', ago(1));
      await message(t, 'cnv_d', 'customer', ago(20));
      await message(t, 'cnv_d', 'bot', ago(20, 50));
      const other = await h.newTenant();
      await message(other, 'cnv_e', 'customer', ago(1));
      await message(other, 'cnv_e', 'bot', ago(1, 5));

      expect((await h.api(t, 'viewer', 'GET', '/bot/metrics')).body).toEqual({ range: '7d', conversationsHandled: 2, handoffs: 1, resolutionRate: 0.5, avgResponseSeconds: 20 });
      expect((await h.api(t, 'viewer', 'GET', '/bot/metrics?range=30d')).body).toEqual({ range: '30d', conversationsHandled: 3, handoffs: 1, resolutionRate: 0.67, avgResponseSeconds: 30 });
      expect((await h.api(t, 'viewer', 'GET', '/bot/metrics?range=90d')).body).toMatchObject({ range: '90d', conversationsHandled: 3 });
      expect((await h.api(other, 'viewer', 'GET', '/bot/metrics')).body).toMatchObject({ conversationsHandled: 1, handoffs: 0, resolutionRate: 1, avgResponseSeconds: 5 });
      expect([400, 422]).toContain((await h.api(t, 'viewer', 'GET', '/bot/metrics?range=1y')).status);
    });
  });

  describe('plan', () => {
    it('con la prueba vencida se lee todo y cualquier cambio responde 402 trial_expired', async () => {
      const t = await h.newTenant();
      const state = await draftState(t);
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'trialing', trialEndsAt: new Date(h.clock.now().getTime() - 1000) } });
      for (const response of [
        await h.api(t, 'owner', 'PATCH', '/bot-config/draft', withChanges(state, { botName: 'X' })),
        await h.api(t, 'owner', 'POST', '/bot-config/publish'),
        await h.api(t, 'owner', 'PUT', '/bot-config', { ...draftOf(state) }),
        await h.api(t, 'owner', 'PUT', '/bot/status', { status: 'active' }),
        await h.api(t, 'owner', 'POST', '/bot-config/suggestions', { prompt: 'amable' }),
      ]) {
        expect([response.status, response.body['code']]).toEqual([402, 'trial_expired']);
      }
      for (const path of ['/bot-config', '/bot-config/draft', '/bot-config/versions', '/bot/status', '/bot/metrics']) {
        expect((await h.api(t, 'owner', 'GET', path)).status, path).toBe(200);
      }
    });
  });
});
