import type { CpRole } from '@salepilot/auth-rbac';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';
import { addDays, bogotaDayOf, eachDay, isCalendarDate, startOfBogotaDay, tenantStatusOf, windowOfDays } from '../domain/metrics.js';

describe('fechas y estados de las métricas', () => {
  it('corta los días en la hora de Bogotá (UTC-5)', () => {
    expect(startOfBogotaDay('2026-11-18').toISOString()).toBe('2026-11-18T05:00:00.000Z');
    expect(bogotaDayOf(new Date('2026-11-19T04:59:59Z'))).toBe('2026-11-18');
    expect(bogotaDayOf(new Date('2026-11-19T05:00:00Z'))).toBe('2026-11-19');
  });

  it('recorre el rango completo y valida fechas reales', () => {
    expect(eachDay('2026-02-27', '2026-03-01')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(isCalendarDate('2026-02-30')).toBe(false);
    expect(isCalendarDate('2026-2-3')).toBe(false);
    expect(windowOfDays('2026-11-18', '2026-11-18').end.getTime() - startOfBogotaDay('2026-11-18').getTime()).toBe(86_400_000);
  });

  it('el estado es la suspensión explícita; sin ella, prueba o activo según la suscripción', () => {
    expect(tenantStatusOf(false, null)).toBe('trial');
    expect(tenantStatusOf(false, 'trialing')).toBe('trial');
    expect(tenantStatusOf(false, 'trial_expired')).toBe('trial');
    expect(tenantStatusOf(false, 'active')).toBe('active');
    // Un pago vencido o una suscripción cancelada no suspenden: solo suspende la plataforma.
    for (const status of ['past_due', 'canceled']) {
      expect(tenantStatusOf(false, status)).toBe('active');
    }
    for (const status of [null, 'trialing', 'active', 'past_due']) {
      expect(tenantStatusOf(true, status)).toBe('suspended');
    }
  });
});

describe('GET /cp/metrics/overview (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  let ipSeq = 0;
  const ip = (): string => `10.88.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const bearer = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}` });
  let today = '';
  const at = (offsetDays: number): Date => new Date(`${addDays(today, offsetDays)}T20:00:00Z`);

  const signIn = async (role: CpRole = 'SUPER_ADMIN') => {
    const account = await h.newCpAccount({ role });
    return { account, ...(await h.cpLogin(account, ip())) };
  };
  const overview = async (token: string, query: string) => h.call('GET', `/cp/metrics/overview?${query}`, undefined, bearer(token), ip());

  beforeAll(async () => {
    h = await startHarness();
    today = bogotaDayOf(h.clock.now());
    // Tres negocios: A activo, B en prueba, C suspendido por la plataforma (con pago vencido, que por sí solo no suspende).
    for (const [id, status] of [['ten_a', 'active'], ['ten_b', 'trialing'], ['ten_c', 'past_due']] as const) {
      const suspension = id === 'ten_c' ? { at: at(-5), reason: 'Prueba de suspensión explícita', byAccountId: 'cpa_x', byRole: 'SUPER_ADMIN' } : null;
      await h.insertDoc('tenants', { _id: id, name: id, createdAt: at(-60), suspension });
      await h.insertDoc('subscriptions', { _id: `sub_${id}`, tenantId: id, status });
    }
    const users: Array<[string, number]> = [['u1', 0], ['u2', 0], ['u3', -1], ['u4', -40]];
    for (const [id, offset] of users) {
      await h.insertDoc('users', { _id: id, email: `${id}@privado.test`, fullName: `Persona ${id}`, createdAt: at(offset) });
    }
    await h.insertDoc('memberships', { _id: 'm1', tenantId: 'ten_a', userId: 'u1', role: 'owner', createdAt: at(0) });
    await h.insertDoc('memberships', { _id: 'm2', tenantId: 'ten_a', userId: 'u2', role: 'agent', createdAt: at(0) });
    const sessions: Array<[string, string, number]> = [
      ['u1', 'ten_a', 0], ['u2', 'ten_a', 0], ['u3', 'ten_b', 0], ['u1', 'ten_a', -1],
      ['u1', 'ten_a', -2], ['u2', 'ten_a', -2], ['u4', 'ten_a', -3],
    ];
    for (const [index, [userId, tenantId, offset]] of sessions.entries()) {
      await h.insertDoc('refresh_tokens', { _id: `rt_${index}`, userId, tenantId, createdAt: at(offset), expiresAt: at(30), usedAt: null, revokedAt: null });
    }
    for (const [index, [tenantId, offset]] of ([['ten_a', 0], ['ten_a', 0], ['ten_a', 0], ['ten_b', -1], ['ten_b', -1]] as const).entries()) {
      await h.insertDoc('messages', { _id: `msg_${index}`, tenantId, conversationId: 'c1', createdAt: at(offset) });
    }
    await h.insertDoc('orders', { _id: 'ord_1', tenantId: 'ten_a', createdAt: at(0) });
  });
  afterAll(async () => {
    await h.stop();
  });

  const range = (): string => `from=${addDays(today, -1)}&to=${today}`;

  it('exige sesión y el permiso metrics:read_aggregate', async () => {
    expect((await h.call('GET', `/cp/metrics/overview?${range()}`, undefined, {}, ip())).status).toBe(401);
    const design = await signIn('DESIGN_ADMIN');
    expect((await overview(design.accessToken, range())).status).toBe(403);
    for (const role of ['OPS_ADMIN', 'UI_QA_ADMIN', 'DEVELOPER'] as const) {
      expect((await overview((await signIn(role)).accessToken, range())).status).toBe(200);
    }
  });

  it('devuelve KPIs y serie coherentes entre sí', async () => {
    const root = await signIn();
    const response = await overview(root.accessToken, range());
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      range: { from: addDays(today, -1), to: today },
      kpis: {
        dailyActiveUsers: 3,
        monthlyActiveUsers: 4,
        newSignups: 3,
        // Activas en los 2 días previos: u1, u2 y u4; siguen activas u1 y u2.
        retentionRate: 0.6667,
        activeTenants: 2,
        suspendedTenants: 1,
        usage: { messages: 5, orders: 1 },
      },
      series: [
        { date: addDays(today, -1), activeUsers: 1, signups: 1, messages: 2 },
        { date: today, activeUsers: 3, signups: 2, messages: 3 },
      ],
      health: 'ok',
    });
  });

  it('un rango sin actividad responde 200 con ceros reales y todos los días', async () => {
    const root = await signIn();
    const response = await overview(root.accessToken, `from=${addDays(today, -200)}&to=${addDays(today, -195)}`);
    expect(response.status).toBe(200);
    const series = response.body['series'] as Array<Record<string, unknown>>;
    expect(series).toHaveLength(6);
    expect(series.every((point) => point['activeUsers'] === 0 && point['signups'] === 0 && point['messages'] === 0)).toBe(true);
    expect((response.body['kpis'] as Record<string, unknown>)['retentionRate']).toBe(0);
  });

  it('filtra por negocio y por estado', async () => {
    const root = await signIn();
    const tenant = await overview(root.accessToken, `${range()}&tenantId=ten_a`);
    expect(tenant.body['kpis']).toMatchObject({ dailyActiveUsers: 2, newSignups: 2, activeTenants: 1, suspendedTenants: 0, usage: { messages: 3, orders: 1 } });
    const trial = await overview(root.accessToken, `${range()}&status=trial`);
    expect(trial.body['kpis']).toMatchObject({ dailyActiveUsers: 1, activeTenants: 1, suspendedTenants: 0, usage: { messages: 2, orders: 0 } });
    const suspended = await overview(root.accessToken, `${range()}&status=suspended`);
    expect(suspended.body['kpis']).toMatchObject({ dailyActiveUsers: 0, activeTenants: 0, suspendedTenants: 1 });
  });

  it('pedir un negocio exige poder verlo: UI_QA_ADMIN y DEVELOPER no tienen tenant:read', async () => {
    const qa = await signIn('UI_QA_ADMIN');
    expect((await overview(qa.accessToken, `${range()}&tenantId=ten_a`)).status).toBe(403);
    expect((await overview(qa.accessToken, range())).status).toBe(200);
  });

  it('una cuenta limitada a un negocio no ve los agregados globales', async () => {
    const scoped = await signIn('OPS_ADMIN');
    await h.patchDoc('cp_accounts', scoped.account.id, { scopes: [{ kind: 'tenant', tenantId: 'ten_a' }] });
    expect((await overview(scoped.accessToken, range())).status).toBe(403);
    expect((await overview(scoped.accessToken, `${range()}&tenantId=ten_a`)).status).toBe(200);
    expect((await overview(scoped.accessToken, `${range()}&tenantId=ten_b`)).status).toBe(403);
  });

  it('rechaza con 422 un rango inválido y dice qué campo falla', async () => {
    const root = await signIn();
    const cases: Array<[string, string]> = [
      [`from=${today}&to=${addDays(today, -1)}`, 'from'],
      [`from=${today}&to=${addDays(today, 1)}`, 'to'],
      [`from=${addDays(today, -366)}&to=${today}`, 'from'],
      ['from=2026-02-30&to=2026-03-01', 'from'],
      ['from=ayer&to=hoy', 'from'],
      [`from=${today}`, 'to'],
      [`${range()}&status=otro`, 'status'],
    ];
    for (const [query, field] of cases) {
      const response = await overview(root.accessToken, query);
      expect(response.status, query).toBe(422);
      expect(JSON.stringify(response.body), query).toContain(field);
    }
    // El límite exacto (366 días) sí se acepta.
    expect((await overview(root.accessToken, `from=${addDays(today, -365)}&to=${today}`)).status).toBe(200);
  });

  it('solo contiene agregados: ni ids ni correos ni nombres de personas', async () => {
    const root = await signIn();
    const text = JSON.stringify((await overview(root.accessToken, range())).body);
    for (const forbidden of ['u1', 'privado.test', 'Persona', 'ten_a', 'userId', 'email']) {
      expect(text).not.toContain(forbidden);
    }
  });
});
