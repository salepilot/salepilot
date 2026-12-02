import type { CpRole } from '@salepilot/auth-rbac';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';

describe('Facturación por negocio (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  let ipSeq = 0;
  const ip = (): string => `10.55.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  let keySeq = 0;
  const key = (): string => `billing-key-${String((keySeq += 1)).padStart(8, '0')}`;
  const REASON = 'Solicitud de soporte aprobada';
  const signIn = async (role: CpRole, scopes?: Array<{ kind: 'tenant'; tenantId: string }>) => {
    const account = await h.newCpAccount({ role, ...(scopes ? { scopes } : {}) });
    return (await h.cpLogin(account, ip())).accessToken;
  };
  const send = (method: 'GET' | 'POST' | 'PUT', path: string, token: string, body?: unknown) =>
    h.call(method, path, body, { authorization: `Bearer ${token}`, ...(method === 'GET' ? {} : { 'idempotency-key': key() }) }, ip());
  const entitlements = async (token: string) => (await h.call('GET', '/billing/entitlements', undefined, { authorization: `Bearer ${token}` }, ip())).body;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  it('lectura con billing:read dentro del alcance; escritura solo SUPER_ADMIN; negocio inexistente 404', async () => {
    const tenant = await h.newTenant({ users: true });
    const other = await h.newTenant({ users: true });
    const support = await signIn('SUPPORT_ADMIN');
    const view = await send('GET', `/cp/tenants/${tenant.tenantId}/billing`, support);
    expect(view.status).toBe(200);
    expect(view.body['subscription']).toMatchObject({ plan: 'free', status: 'trialing', manual: false, trialExtensions: 0 });
    expect(JSON.stringify(view.body)).not.toMatch(/passwordHash|@|refresh/i);
    expect((await send('POST', `/cp/tenants/${tenant.tenantId}/billing/trial-extension`, support, { days: 3, reason: REASON })).status).toBe(403);
    expect((await send('GET', '/cp/tenants/ten_no_existe/billing', support)).status).toBe(404);
    const scoped = await signIn('OPS_ADMIN', [{ kind: 'tenant', tenantId: tenant.tenantId }]);
    expect((await send('GET', `/cp/tenants/${other.tenantId}/billing`, scoped)).status).toBe(403);
    expect((await send('GET', `/cp/tenants/${tenant.tenantId}/billing`, await signIn('DESIGN_ADMIN'))).status).toBe(403);
  });

  it('extiende la prueba con motivo, hasta 3 veces, y no a un negocio que paga', async () => {
    const root = await signIn('SUPER_ADMIN');
    const tenant = await h.newTenant({ users: true });
    const path = `/cp/tenants/${tenant.tenantId}/billing/trial-extension`;
    const first = await send('GET', `/cp/tenants/${tenant.tenantId}/billing`, root);
    const endsBefore = Date.parse(String(Object(first.body['subscription'])['trialEndsAt']));
    expect((await send('POST', path, root, { days: 3, reason: 'corto' })).status).toBe(422);
    expect((await send('POST', path, root, { days: 15, reason: REASON })).status).toBe(422);
    const done = await send('POST', path, root, { days: 7, reason: REASON });
    expect(done.status).toBe(200);
    expect(Date.parse(String(Object(done.body['subscription'])['trialEndsAt']))).toBeGreaterThanOrEqual(endsBefore + 7 * 86_400_000 - 1000);
    expect(Object(done.body['subscription'])['trialExtensions']).toBe(1);
    await send('POST', path, root, { days: 1, reason: REASON });
    await send('POST', path, root, { days: 1, reason: REASON });
    const fourth = await send('POST', path, root, { days: 1, reason: REASON });
    expect(fourth.status).toBe(409);
    expect(fourth.body['code']).toBe('trial_not_extendable');
    // Un negocio que ya paga con plan manual no tiene prueba que extender.
    await send('PUT', `/cp/tenants/${tenant.tenantId}/billing/plan`, root, { plan: 'pro', periodDays: 30, reason: REASON });
    expect((await send('POST', path, root, { days: 1, reason: REASON })).body['code']).toBe('trial_not_extendable');
    const audit = await send('GET', '/cp/audit?limit=100', root);
    expect(JSON.stringify(audit.body)).toContain('billing.trial_extend');
  });

  it('asigna un plan a mano: sube los límites y al vencer el periodo vuelve a solo lectura', async () => {
    const root = await signIn('SUPER_ADMIN');
    const tenant = await h.newTenant({ users: true });
    const path = `/cp/tenants/${tenant.tenantId}/billing/plan`;
    expect((await send('PUT', path, root, { plan: 'pro', periodDays: 0, reason: REASON })).status).toBe(422);
    const set = await send('PUT', path, root, { plan: 'pro', periodDays: 30, reason: REASON });
    expect(set.status).toBe(200);
    expect(set.body['subscription']).toMatchObject({ plan: 'pro', status: 'active', manual: true });
    expect(Object(set.body['limits'])['seats']).toBe(10);
    expect(Object(await entitlements(tenant.tokens.owner))['limits']).toMatchObject({ seats: 10 });
    // Vence por el reloj del servidor: sin plan vigente el negocio queda en solo lectura.
    await h.patchDoc('subscriptions', await subscriptionId(tenant.tenantId), { currentPeriodEnd: new Date(h.clock.now().getTime() - 1000) });
    const expired = await send('GET', `/cp/tenants/${tenant.tenantId}/billing`, root);
    expect(Object(expired.body['subscription'])['status']).toBe('canceled');
    // Una suscripción que cobra la pasarela (no manual) no se reemplaza a mano.
    const paid = await h.newTenant({ users: true });
    await send('GET', `/cp/tenants/${paid.tenantId}/billing`, root);
    await h.patchDoc('subscriptions', await subscriptionId(paid.tenantId), { planId: 'plan_business', status: 'active', billingInterval: 'month', manual: false, trialEndsAt: null });
    const blocked = await send('PUT', `/cp/tenants/${paid.tenantId}/billing/plan`, root, { plan: 'pro', periodDays: 30, reason: REASON });
    expect(blocked.status).toBe(409);
    expect(blocked.body['code']).toBe('subscription_managed_by_gateway');
  });

  it('concede un cupo extra temporal que suma al límite y se puede retirar; con topes', async () => {
    const root = await signIn('SUPER_ADMIN');
    const tenant = await h.newTenant({ users: true });
    const base = Object(Object((await send('GET', `/cp/tenants/${tenant.tenantId}/billing`, root)).body)['limits'])['seats'];
    const path = `/cp/tenants/${tenant.tenantId}/billing/grants`;
    const body = { limitKey: 'seats', extra: 5, expiresAt: new Date(h.clock.now().getTime() + 30 * 86_400_000).toISOString(), reason: REASON };
    expect((await send('POST', path, root, { ...body, extra: 1_000_000 })).status).toBe(422);
    expect((await send('POST', path, root, { ...body, expiresAt: new Date(h.clock.now().getTime() - 1000).toISOString() })).status).toBe(422);
    expect((await send('POST', path, root, { ...body, expiresAt: new Date(h.clock.now().getTime() + 400 * 86_400_000).toISOString() })).status).toBe(422);
    const created = await send('POST', path, root, body);
    expect(created.status).toBe(201);
    expect(Object(created.body['limits'])['seats']).toBe(Number(base) + 5);
    expect(Object(await entitlements(tenant.tokens.owner))['limits']).toMatchObject({ seats: Number(base) + 5 });
    const grants = Array.isArray(created.body['grants']) ? created.body['grants'] : [];
    const grantId = String(Object(grants[0])['id']);
    const revoked = await send('POST', `${path}/${grantId}/revoke`, root, { reason: REASON });
    expect(revoked.status).toBe(200);
    expect(Object(revoked.body['limits'])['seats']).toBe(Number(base));
    expect((await send('POST', `${path}/${grantId}/revoke`, root, { reason: REASON })).body['code']).toBe('grant_not_active');
  });

  const subscriptionId = async (tenantId: string): Promise<string> => {
    const docs = await h.findDocs('subscriptions', { tenantId });
    return String(Object(docs[0])['_id']);
  };
});
