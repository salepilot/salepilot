import { createHmac } from 'node:crypto';
import type { CpRole } from '@salepilot/auth-rbac';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';
import { createFlagReader } from '../infrastructure/flagReader.js';
import { CO_HOLIDAYS, colombianHolidays, dueDateOf, looksLikePersonalData, plansProblems, type PlansConfig } from '../domain/platform.js';

const plan = (limits: Record<string, number>, features: Record<string, boolean>) => ({ limits, features });

describe('reglas de la plataforma (dominio)', () => {
  const base: PlansConfig = {
    plan_free: plan({ seats: 2, channels: 1 }, { bookings: true }),
    plan_pro: plan({ seats: 5, channels: 3 }, { bookings: true }),
    plan_business: plan({ seats: 10, channels: 9 }, { bookings: true }),
  };

  it('exige Gratuito ≤ Pro ≤ Business, enteros, puestos ≥ 1 y funciones de Pro dentro de Business', () => {
    expect(plansProblems(base, base)).toEqual([]);
    const inverted = { ...base, plan_pro: plan({ seats: 11, channels: 3 }, { bookings: true }) };
    expect(plansProblems(inverted, base).map((problem) => problem.field)).toContain('plans.plan_pro.limits.seats');
    const noSeats = { ...base, plan_free: plan({ seats: 0, channels: 1 }, { bookings: true }) };
    expect(plansProblems(noSeats, base).map((problem) => problem.field)).toContain('plans.plan_free.limits.seats');
    const fractional = { ...base, plan_pro: plan({ seats: 5.5, channels: 3 }, { bookings: true }) };
    expect(plansProblems(fractional, base)).not.toEqual([]);
    const lostFeature = { ...base, plan_business: plan({ seats: 10, channels: 9 }, { bookings: false }) };
    expect(plansProblems(lostFeature, base).map((problem) => problem.field)).toContain('plans.plan_business.features.bookings');
  });

  it('la fecha límite legal cuenta 15 días hábiles de Bogotá sin festivos ni fines de semana', () => {
    // Martes 1 dic 2026: se saltan el 8 de diciembre (festivo) y los fines de semana → miércoles 23 a las 23:59:59 de Bogotá.
    expect(dueDateOf(new Date('2026-12-01T15:00:00Z')).toISOString()).toBe('2026-12-24T04:59:59.000Z');
    // Lo recibido tarde en la noche de Bogotá (UTC ya es el día siguiente) cuenta como el día de Bogotá.
    expect(dueDateOf(new Date('2026-12-02T03:00:00Z')).toISOString()).toBe('2026-12-24T04:59:59.000Z');
  });

  it('calcula los festivos de Colombia (Ley Emiliani y Semana Santa) sin lista que caduque', () => {
    // Referencia verificada: el calendario fijo que se usaba antes para 2027.
    expect(colombianHolidays(2027)).toEqual([
      '2027-01-01', '2027-01-11', '2027-03-22', '2027-03-25', '2027-03-26', '2027-05-01', '2027-05-10', '2027-05-31',
      '2027-06-07', '2027-07-05', '2027-07-20', '2027-08-07', '2027-08-16', '2027-10-18', '2027-11-01', '2027-11-15',
      '2027-12-08', '2027-12-25',
    ]);
    // 2028 ya no depende de una lista fija: Reyes y San José pasan al lunes y Pascua cae el 16 de abril.
    expect(colombianHolidays(2028)).toEqual(expect.arrayContaining(['2028-01-10', '2028-03-20', '2028-04-13', '2028-04-14']));
    expect(CO_HOLIDAYS).toContain('2035-12-25');
    expect(new Set(CO_HOLIDAYS).size).toBe(CO_HOLIDAYS.length);
  });

  it('rechaza correos, teléfonos y documentos en textos libres', () => {
    expect(looksLikePersonalData('caso 2026-0042')).toBe(false);
    expect(looksLikePersonalData('escribió persona@correo.co')).toBe(true);
    expect(looksLikePersonalData('cédula 1.023.456.789')).toBe(true);
  });
});

describe('banderas del catálogo', () => {
  it('rige la excepción del negocio, luego el valor global y, sin cambios, el del catálogo', async () => {
    const stored = [{ key: 'assistant.live', enabled: false, overrides: [{ scope: { kind: 'tenant' as const, id: 'ten_a' }, enabled: true }], version: 2, updatedAt: new Date() }];
    const reader = createFlagReader({ list: async () => stored, get: async () => null, save: async () => 'ok' });
    expect(await reader.enabled('assistant.live', 'ten_a')).toBe(true);
    expect(await reader.enabled('assistant.live', 'ten_b')).toBe(false);
    expect(await reader.enabled('bot.simulator.ai', 'ten_b')).toBe(true);
    expect(await reader.enabled('bookings.online_payment', null)).toBe(false);
  });
});

describe('Administración de la plataforma (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  let ipSeq = 0;
  const ip = (): string => `10.88.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  let keySeq = 0;
  const key = (): string => `platform-key-${String((keySeq += 1)).padStart(8, '0')}`;
  const signIn = async (role: CpRole) => (await h.cpLogin(await h.newCpAccount({ role }), ip())).accessToken;
  const send = (method: 'GET' | 'POST' | 'PUT' | 'PATCH', path: string, token: string | null, body?: unknown, headers: Record<string, string> = {}, from = ip()) =>
    h.call(method, path, body, { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, from);
  const mutate = (method: 'POST' | 'PUT' | 'PATCH', path: string, token: string, body: unknown, headers: Record<string, string> = {}) =>
    send(method, path, token, body, { 'idempotency-key': key(), ...headers });
  const list = (value: unknown): Array<Record<string, unknown>> => (Array.isArray(value) ? value.map((item) => Object(item)) : []);

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  it('planes: solo SUPER_ADMIN; avisa el impacto antes de bajar un cupo y el cambio llega a los negocios', async () => {
    const root = await signIn('SUPER_ADMIN');
    const support = await signIn('SUPPORT_ADMIN');
    const tenant = await h.newTenant({ users: true });
    const owner = { authorization: `Bearer ${tenant.tokens.owner}` };
    const before = await h.call('GET', '/billing/entitlements', undefined, owner, ip());
    expect(before.body['limits']).toMatchObject({ seats: 5 });

    const current = await send('GET', '/cp/plans', support);
    expect(current.status).toBe(200);
    expect(current.body).toMatchObject({ version: 1, isDefault: true });
    const plans = list(current.body['plans']);
    const edit = (seats: number) => ({
      plans: plans.map((item) => (item['planId'] === 'plan_free' ? { ...item, limits: { ...Object(item['limits']), seats } } : item)),
      reason: 'Ajuste de cupos del plan gratuito',
    });

    expect((await mutate('PUT', '/cp/plans', support, edit(3), { 'if-match': '"1"' })).status).toBe(403);
    expect((await send('PUT', '/cp/plans', root, edit(3), { 'idempotency-key': key() })).status).toBe(428);
    // El negocio de la prueba ya usa más puestos que 3: sin confirmar, 409 con el detalle.
    const warned = await mutate('PUT', '/cp/plans', root, edit(3), { 'if-match': '"1"' });
    expect(warned.status).toBe(409);
    expect(warned.body['code']).toBe('plan_change_impacts_tenants');
    expect(JSON.stringify(warned.body)).toContain('plan_free');
    // Gratuito no puede superar a Pro.
    expect((await mutate('PUT', '/cp/plans', root, { ...edit(99), acknowledgeImpact: true }, { 'if-match': '"1"' })).status).toBe(422);
    const saved = await mutate('PUT', '/cp/plans', root, { ...edit(3), acknowledgeImpact: true }, { 'if-match': '"1"' });
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({ version: 2, isDefault: false });
    expect((await mutate('PUT', '/cp/plans', root, { ...edit(4), acknowledgeImpact: true }, { 'if-match': '"1"' })).status).toBe(409);
    expect(JSON.stringify((await send('GET', '/cp/audit?action=plans.set', root)).body)).toContain('plan_free.seats 5 → 3');
    // La caché del origen de planes dura 15 s: la prueba espera a que venza.
    await new Promise((resolve) => setTimeout(resolve, 16_000));
    const after = await h.call('GET', '/billing/entitlements', undefined, owner, ip());
    expect(after.body['limits']).toMatchObject({ seats: 3 });
  });

  it('operación: lectura con ops:read, ejecutar un trabajo solo SUPER_ADMIN con motivo, y queda la última corrida', async () => {
    const root = await signIn('SUPER_ADMIN');
    const support = await signIn('SUPPORT_ADMIN');
    const designer = await signIn('DESIGN_ADMIN');
    expect((await send('GET', '/cp/ops', designer)).status).toBe(403);
    const ops = await send('GET', '/cp/ops', support);
    expect(ops.status).toBe(200);
    expect(list(ops.body['jobs']).some((job) => job['name'] === 'bookings-expire-offers' && job['status'] === 'never')).toBe(true);
    expect(ops.body['mail']).toMatchObject({ limit: 100, bookings: null });
    expect((await mutate('POST', '/cp/ops/jobs/bookings-expire-offers/run', support, { reason: 'Revisión de rutina del trabajo' })).status).toBe(403);
    expect((await mutate('POST', '/cp/ops/jobs/bookings-expire-offers/run', root, { reason: 'corto' })).status).toBe(422);
    expect((await mutate('POST', '/cp/ops/jobs/no-existe/run', root, { reason: 'Revisión de rutina del trabajo' })).status).toBe(404);
    const run = await mutate('POST', '/cp/ops/jobs/bookings-expire-offers/run', root, { reason: 'Revisión de rutina del trabajo' });
    expect(run.status).toBe(200);
    expect(run.body).toMatchObject({ name: 'bookings-expire-offers', status: 'completed' });
    const again = await send('GET', '/cp/ops', support);
    expect(list(again.body['jobs']).find((job) => job['name'] === 'bookings-expire-offers')).toMatchObject({ status: 'completed', trigger: 'manual' });
  });

  it('un webhook de pagos rechazado queda en Operación sin datos de personas', async () => {
    const support = await signIn('SUPPORT_ADMIN');
    const tenant = await h.newTenant({ users: true });
    const rejected = await h.app.inject({ method: 'POST', url: `/webhooks/pagos/${tenant.tenantId}`, payload: '{}', headers: { 'content-type': 'application/json', 'x-event-checksum': 'no-valido' }, remoteAddress: ip() });
    expect(rejected.statusCode).toBeGreaterThanOrEqual(400);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ops = await send('GET', '/cp/ops', support);
    const failures = list(Object(ops.body['webhooks'])['items']);
    expect(failures[0]).toMatchObject({ provider: 'payments', tenantId: tenant.tenantId });
    expect(JSON.stringify(failures)).not.toContain('no-valido');
  });

  it('privacidad: registra con plazo legal, exige evidencia sin datos personales y no se cierra dos veces', async () => {
    const support = await signIn('SUPPORT_ADMIN');
    const designer = await signIn('DESIGN_ADMIN');
    const tenant = await h.newTenant({ users: true });
    const input = { tenantId: tenant.tenantId, kind: 'erasure', channel: 'email', reference: 'caso-2026-0042' };
    expect((await mutate('POST', '/cp/privacy', designer, input)).status).toBe(403);
    expect((await mutate('POST', '/cp/privacy', support, { ...input, reference: 'persona@correo.co' })).status).toBe(422);
    expect((await mutate('POST', '/cp/privacy', support, { ...input, tenantId: 'ten_no_existe' })).status).toBe(404);
    const created = await mutate('POST', '/cp/privacy', support, input);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ status: 'pending', overdue: false, attendedAt: null });
    expect(Date.parse(String(created.body['dueAt']))).toBeGreaterThan(Date.now() + 14 * 86_400_000);
    const id = String(created.body['id']);
    expect((await mutate('POST', `/cp/privacy/${id}/attend`, support, { outcome: 'done', evidence: 'poco' })).status).toBe(422);
    expect((await mutate('POST', `/cp/privacy/${id}/attend`, support, { outcome: 'done', evidence: 'Datos suprimidos; comprobante: persona@correo.co' })).status).toBe(422);
    const done = await mutate('POST', `/cp/privacy/${id}/attend`, support, { outcome: 'done', evidence: 'Supresión ejecutada y verificada en producción' });
    expect(done.status).toBe(200);
    expect(done.body).toMatchObject({ status: 'done', outcome: 'done', attendedByRole: 'SUPPORT_ADMIN' });
    expect((await mutate('POST', `/cp/privacy/${id}/attend`, support, { outcome: 'rejected', evidence: 'Segundo intento de cierre' })).status).toBe(409);
    const open = await send('GET', '/cp/privacy?status=pending', support);
    expect(list(open.body['items']).some((item) => item['id'] === id)).toBe(false);
  });

  it('soporte: crea, asigna con versión y resolver exige nota', async () => {
    const support = await signIn('SUPPORT_ADMIN');
    const created = await mutate('POST', '/cp/support', support, { kind: 'claim', subject: 'Cobro duplicado', summary: 'El negocio reporta un cobro repetido; ver caso interno 31.', priority: 'high' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ status: 'open', version: 1, assigneeId: null });
    expect((await mutate('POST', '/cp/support', support, { kind: 'claim', subject: 'Dato personal', summary: 'Llamar al 3001234567 para resolver', priority: 'low' })).status).toBe(422);
    const id = String(created.body['id']);
    const taken = await mutate('PATCH', `/cp/support/${id}`, support, { status: 'in_progress', assignToMe: true }, { 'if-match': '"1"' });
    expect(taken.status).toBe(200);
    expect(taken.body).toMatchObject({ status: 'in_progress', version: 2 });
    expect(taken.body['assigneeId']).not.toBeNull();
    expect((await mutate('PATCH', `/cp/support/${id}`, support, { status: 'waiting' }, { 'if-match': '"1"' })).status).toBe(409);
    expect((await mutate('PATCH', `/cp/support/${id}`, support, { status: 'resolved' }, { 'if-match': '"2"' })).status).toBe(422);
    const resolved = await mutate('PATCH', `/cp/support/${id}`, support, { status: 'resolved', resolution: 'Se anuló el cobro duplicado y se avisó al negocio.' }, { 'if-match': '"2"' });
    expect(resolved.body).toMatchObject({ status: 'resolved', version: 3 });
  });

  it('abuso: lista orígenes por resumen (nunca la IP), bloquea de forma temporal y reversible, y solo SUPER_ADMIN', async () => {
    const root = await signIn('SUPER_ADMIN');
    const support = await signIn('SUPPORT_ADMIN');
    const blockedIp = '10.77.0.5';
    const subjectId = createHmac('sha256', 'x'.repeat(32)).update(`abuse:${blockedIp}`).digest('hex').slice(0, 24);
    const now = new Date();
    await h.insertDoc('cp_abuse_counters', { _id: `${now.getTime()}:ip:${subjectId}`, kind: 'ip', subjectId, tenantId: null, rateLimited: 9, authFailures: 0, bucket: now, lastAt: now, expiresAt: new Date(now.getTime() + 86_400_000) });
    const overview = await send('GET', '/cp/abuse', support);
    expect(overview.status).toBe(200);
    expect(list(overview.body['subjects']).find((item) => item['id'] === subjectId)).toMatchObject({ kind: 'ip', rateLimited: 9, block: null });
    expect(JSON.stringify(overview.body)).not.toContain(blockedIp);

    const input = { subjectId, minutes: 30, reason: 'Ráfagas de intentos desde un mismo origen' };
    expect((await mutate('POST', '/cp/abuse/blocks', support, input)).status).toBe(403);
    expect((await mutate('POST', '/cp/abuse/blocks', root, { ...input, minutes: 1 })).status).toBe(422);
    const block = await mutate('POST', '/cp/abuse/blocks', root, input);
    expect(block.status).toBe(201);
    expect((await mutate('POST', '/cp/abuse/blocks', root, input)).status).toBe(409);
    // El origen bloqueado recibe 429; el Control Plane y los demás orígenes siguen sin cambios.
    await new Promise((resolve) => setTimeout(resolve, 5_500));
    expect((await send('GET', '/auth/me', null, undefined, {}, blockedIp)).status).toBe(429);
    expect((await send('GET', '/cp/abuse', root, undefined, {}, blockedIp)).status).toBe(200);
    expect((await send('GET', '/auth/me', null, undefined, {}, ip())).status).toBe(401);
    const released = await mutate('POST', `/cp/abuse/blocks/${String(block.body['id'])}/release`, root, { reason: 'Falsa alarma confirmada con el negocio' });
    expect(released.body).toMatchObject({ active: false });
    expect((await mutate('POST', `/cp/abuse/blocks/${String(block.body['id'])}/release`, root, { reason: 'Segunda liberación del mismo bloqueo' })).status).toBe(409);
    await new Promise((resolve) => setTimeout(resolve, 5_500));
    expect((await send('GET', '/auth/me', null, undefined, {}, blockedIp)).status).toBe(401);
  });

  it('cambiar el rol o dar de baja a quien suplanta cierra su suplantación al instante', async () => {
    const root = await signIn('SUPER_ADMIN');
    const tenant = await h.newTenant({ users: true });
    const start = async () => {
      const account = await h.newCpAccount({ role: 'SUPPORT_ADMIN' });
      const token = (await h.cpLogin(account, ip())).accessToken;
      const started = await mutate('POST', '/cp/impersonation', token, { userId: tenant.userIds.admin, tenantId: tenant.tenantId, reason: 'Revisar el pedido reportado' });
      expect(started.status).toBe(201);
      const panel = String(started.body['accessToken']);
      expect((await send('GET', '/team/members', panel)).status).toBe(200);
      return { account, panel };
    };
    const demoted = await start();
    expect((await mutate('PUT', `/cp/accounts/${demoted.account.id}/role`, root, { role: 'UI_QA_ADMIN' })).status).toBe(200);
    expect((await send('GET', '/team/members', demoted.panel)).status).toBe(401);
    const disabled = await start();
    await h.patchDoc('cp_accounts', disabled.account.id, { disabled: true });
    expect((await send('GET', '/team/members', disabled.panel)).status).toBe(401);
  });

  it('negocio de pruebas: solo SUPER_ADMIN lo etiqueta; estados forzados y respuestas forzadas rigen solo ahí', async () => {
    const root = await signIn('SUPER_ADMIN');
    const qa = await h.newCpAccount({ role: 'UI_QA_ADMIN' });
    const qaToken = (await h.cpLogin(qa, ip())).accessToken;
    const tenant = await h.newTenant({ users: true });
    const reason = { reason: 'Negocio para pruebas de interfaz' };
    const base = `/cp/sandbox/tenants/${tenant.tenantId}`;
    // Sin etiqueta no se fuerza nada (y quien prueba no puede etiquetar).
    const refused = await mutate('POST', `${base}/state`, qaToken, { state: 'past_due', ...reason });
    expect(refused.status).toBe(409);
    expect(refused.body['code']).toBe('not_sandbox_tenant');
    expect((await mutate('PUT', base, qaToken, { sandbox: true, ...reason })).status).toBe(403);
    expect((await mutate('PUT', base, root, { sandbox: true, ...reason })).body).toMatchObject({ sandbox: true, state: 'trial' });
    expect((await send('GET', '/cp/sandbox/tenants', qaToken)).body['items']).toEqual(expect.arrayContaining([expect.objectContaining({ tenantId: tenant.tenantId })]));

    const owner = { authorization: `Bearer ${tenant.tokens.owner}` };
    for (const state of ['past_due', 'canceled', 'trial_expired'] as const) {
      expect((await mutate('POST', `${base}/state`, qaToken, { state, ...reason })).body).toMatchObject({ state });
      expect((await h.call('GET', '/billing/subscription', undefined, owner, ip())).body['status']).toBe(state);
    }
    expect((await mutate('POST', `${base}/reset`, qaToken, reason)).body).toMatchObject({ state: 'trial' });
    expect((await h.call('GET', '/billing/subscription', undefined, owner, ip())).body['status']).toBe('trialing');

    // Respuesta forzada: solo en una llamada suplantada sobre el negocio etiquetado.
    const scenarios = { emptyState: false, forceError: false, forcedStatus: 403, latencyMs: 0, quotaExceeded: false, flagOverrides: {} };
    expect((await send('PUT', '/cp/sandbox/scenarios', root, scenarios)).status).toBe(200);
    const started = await mutate('POST', '/cp/impersonation', root, { userId: tenant.userIds.admin, tenantId: tenant.tenantId, reason: 'Revisar el estado forzado' });
    const forced = await send('GET', '/team/members', String(started.body['accessToken']));
    expect(forced.status).toBe(403);
    expect(forced.body['code']).toBe('forbidden');
    const real = await h.newTenant({ users: true });
    const realStarted = await mutate('POST', '/cp/impersonation', root, { userId: real.userIds.admin, tenantId: real.tenantId, reason: 'Revisar un negocio real' });
    expect((await send('GET', '/team/members', String(realStarted.body['accessToken']))).status).toBe(200);
  });

  it('la ficha del negocio resume canales, tienda e integraciones sin datos de clientes', async () => {
    const support = await signIn('SUPPORT_ADMIN');
    const tenant = await h.newTenant({ users: true });
    const overview = await send('GET', `/cp/tenants/${tenant.tenantId}/overview`, support);
    expect(overview.status).toBe(200);
    expect(overview.body).toMatchObject({ tenantId: tenant.tenantId, store: { status: 'draft' }, channels: [], integrations: [] });
    expect(Object(overview.body['usage'])['limits']).toBeDefined();
    expect((await send('GET', '/cp/tenants/ten_no_existe/overview', support)).status).toBe(404);
  });
});
