import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';
import { bogotaDay, conversationView, customerSays, newBotScenario, teamOpensTomorrow, type BotScenario } from '../../../testing/botFixtures.js';

type Json = Record<string, unknown>;

/** Fecha (YYYY-MM-DD, Bogotá) a `days` días de hoy. */
const dateAfter = (now: Date, days: number): string => new Date(Date.parse(`${bogotaDay(now).date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

describe('devoluciones de llamada (POST /callbacks): traspaso diferido, idempotencia y estado en la conversación', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });
  beforeEach(() => {
    h.llm.reset();
    h.meta.reset();
  });

  let seq = 0;
  /** Una conversación con traspaso diferido (el equipo abre mañana de 08:00 a 09:00 hora de Bogotá). */
  const deferred = async (s: BotScenario): Promise<string> => {
    seq += 1;
    const doc = await customerSays(h, s, { text: 'necesito un asesor', from: `5731200000${String(seq).padStart(2, '0')}` });
    await h.flushBot();
    return String(doc['_id']);
  };
  const tomorrowAt = (time: string): string => `${dateAfter(h.clock.now(), 1)}T${time}:00-05:00`;
  const callbackDocs = (s: BotScenario) => h.mongo.db.collection('callbacks').find({ tenantId: s.tenant.tenantId }).toArray();

  const scenario = () => newBotScenario(h, { handoffHours: teamOpensTomorrow(h.clock.now()), callbackEnabled: true });

  it('agenda la devolución de una conversación diferida y deja su estado en la conversación', async () => {
    const s = await scenario();
    const conversationId = await deferred(s);
    expect(await conversationView(h, s.tenant, conversationId)).toMatchObject({ handoffDeferred: true, callbackAvailable: true, callbackRequestedAt: null, callbackPreferredAt: null });

    const created = await h.api(s.tenant, 'agent', 'POST', '/callbacks', { conversationId, preferredAt: tomorrowAt('08:30'), notes: 'Prefiere después de las 8:30.' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ conversationId, contactName: 'Ana', notes: 'Prefiere después de las 8:30.', status: 'pending' });
    expect(new Date(String(created.body['preferredAt'])).toISOString()).toBe(new Date(tomorrowAt('08:30')).toISOString());
    expect(String(created.body['id'])).toMatch(/^cb_/);

    const shown = await conversationView(h, s.tenant, conversationId);
    expect(shown).toMatchObject({ status: 'bot_active', handoffDeferred: true, callbackAvailable: false });
    expect(new Date(String(shown['callbackPreferredAt'])).toISOString()).toBe(new Date(tomorrowAt('08:30')).toISOString());
    expect(typeof shown['callbackRequestedAt']).toBe('string');
  });

  it('es idempotente por conversación: repetir la misma solicitud devuelve la existente; otra fecha con una pendiente es 409', async () => {
    const s = await scenario();
    const conversationId = await deferred(s);
    const body = { conversationId, preferredAt: tomorrowAt('08:15') };
    const first = await h.api(s.tenant, 'owner', 'POST', '/callbacks', body);
    const again = await h.api(s.tenant, 'admin', 'POST', '/callbacks', body);
    expect([first.status, again.status]).toEqual([201, 201]);
    expect(again.body['id']).toBe(first.body['id']);
    expect(await callbackDocs(s)).toHaveLength(1);

    const other = await h.api(s.tenant, 'owner', 'POST', '/callbacks', { conversationId, preferredAt: tomorrowAt('08:45') });
    expect([other.status, other.body['code']]).toEqual([409, 'callback_exists']);
    expect(await callbackDocs(s)).toHaveLength(1);
  });

  it('dos peticiones iguales a la vez crean una sola solicitud', async () => {
    const s = await scenario();
    const conversationId = await deferred(s);
    const body = { conversationId, preferredAt: tomorrowAt('08:20') };
    const results = await Promise.all([h.api(s.tenant, 'owner', 'POST', '/callbacks', body), h.api(s.tenant, 'agent', 'POST', '/callbacks', body), h.api(s.tenant, 'admin', 'POST', '/callbacks', body)]);
    expect(results.map((result) => result.status)).toEqual([201, 201, 201]);
    expect(new Set(results.map((result) => result.body['id'])).size).toBe(1);
    expect(await callbackDocs(s)).toHaveLength(1);
  });

  it('valida la fecha: futura, hasta 14 días y dentro del horario del equipo', async () => {
    const s = await scenario();
    const conversationId = await deferred(s);
    const field = (response: { body: Json }): string => JSON.stringify(response.body['details']);
    const past = await h.api(s.tenant, 'owner', 'POST', '/callbacks', { conversationId, preferredAt: new Date(h.clock.now().getTime() - 3_600_000).toISOString() });
    expect([past.status, field(past)]).toEqual([422, expect.stringContaining('preferredAt')]);
    const far = await h.api(s.tenant, 'owner', 'POST', '/callbacks', { conversationId, preferredAt: `${dateAfter(h.clock.now(), 20)}T08:30:00-05:00` });
    expect(far.status).toBe(422);
    const closed = await h.api(s.tenant, 'owner', 'POST', '/callbacks', { conversationId, preferredAt: tomorrowAt('15:00') });
    expect([closed.status, field(closed)]).toEqual([422, expect.stringContaining('preferredAt')]);
    expect([400, 422]).toContain((await h.api(s.tenant, 'owner', 'POST', '/callbacks', { conversationId, preferredAt: 'mañana' })).status);
    expect([400, 422]).toContain((await h.api(s.tenant, 'owner', 'POST', '/callbacks', { conversationId, preferredAt: tomorrowAt('08:30'), notes: 'x'.repeat(501) })).status);
    expect(await callbackDocs(s)).toHaveLength(0);
    expect(await conversationView(h, s.tenant, conversationId)).toMatchObject({ callbackAvailable: true, callbackRequestedAt: null });
  });

  it('solo aplica a una conversación diferida con devolución ofrecida: 409 callback_not_available en los demás casos', async () => {
    const s = await scenario();
    const preferredAt = tomorrowAt('08:30');
    // Traspaso normal (el equipo está disponible): no es diferido.
    const normal = await newBotScenario(h, { callbackEnabled: false });
    const open = await customerSays(h, normal, { text: 'quiero un asesor' });
    await h.flushBot();
    const notDeferred = await h.api(normal.tenant, 'owner', 'POST', '/callbacks', { conversationId: String(open['_id']), preferredAt });
    expect([notDeferred.status, notDeferred.body['code']]).toEqual([409, 'callback_not_available']);
    // Diferido, pero el negocio no ofrece devolución de llamada.
    const noOffer = await newBotScenario(h, { handoffHours: teamOpensTomorrow(h.clock.now()), callbackEnabled: false });
    const withoutOffer = await customerSays(h, noOffer, { text: 'necesito un asesor' });
    await h.flushBot();
    expect(await conversationView(h, noOffer.tenant, String(withoutOffer['_id']))).toMatchObject({ handoffDeferred: true, callbackAvailable: false });
    const refused = await h.api(noOffer.tenant, 'owner', 'POST', '/callbacks', { conversationId: String(withoutOffer['_id']), preferredAt });
    expect([refused.status, refused.body['code']]).toEqual([409, 'callback_not_available']);
    // Conversación cerrada.
    const conversationId = await deferred(s);
    await h.api(s.tenant, 'owner', 'POST', `/conversations/${conversationId}/close`);
    expect((await h.api(s.tenant, 'owner', 'POST', '/callbacks', { conversationId, preferredAt })).body['code']).toBe('callback_not_available');
  });

  it('una persona que toma la conversación deja de verla como diferida y ya no admite devolución nueva', async () => {
    const s = await scenario();
    const conversationId = await deferred(s);
    await h.api(s.tenant, 'agent', 'POST', `/conversations/${conversationId}/take`);
    const response = await h.api(s.tenant, 'agent', 'POST', '/callbacks', { conversationId, preferredAt: tomorrowAt('08:30') });
    expect([response.status, response.body['code']]).toEqual([409, 'callback_not_available']);
  });

  it('cada negocio ve solo lo suyo (404), viewer no puede (403), sin sesión 401 y con la prueba vencida 402', async () => {
    const a = await scenario();
    const b = await scenario();
    const conversationId = await deferred(a);
    const preferredAt = tomorrowAt('08:30');
    expect((await h.api(b.tenant, 'owner', 'POST', '/callbacks', { conversationId, preferredAt })).status).toBe(404);
    expect((await h.api(a.tenant, 'owner', 'POST', '/callbacks', { conversationId: 'cnv_no_existe', preferredAt })).status).toBe(404);
    expect((await h.api(a.tenant, 'viewer', 'POST', '/callbacks', { conversationId, preferredAt })).status).toBe(403);
    expect((await h.call('POST', '/callbacks', { conversationId, preferredAt })).status).toBe(401);
    await h.mongo.db.collection('subscriptions').updateOne({ tenantId: a.tenant.tenantId }, { $set: { status: 'trialing', trialEndsAt: new Date(h.clock.now().getTime() - 1000) } });
    expect((await h.api(a.tenant, 'owner', 'POST', '/callbacks', { conversationId, preferredAt })).body['code']).toBe('trial_expired');
    expect(await callbackDocs(a)).toHaveLength(0);
  });
});
