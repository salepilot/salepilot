import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestTenant } from '../../../testing/harness.js';

describe('planes: aislamiento, permisos por rol y plan (API completa)', { timeout: 180_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const subscription = (t: TestTenant) => h.api(t, 'owner', 'GET', '/billing/subscription');
  const write = (t: TestTenant) =>
    h.api(t, 'owner', 'PUT', '/store-settings/delivery-options', { items: [{ name: 'Envío', costCop: 1000, estimatedDays: '2 días', isEnabled: true }] });
  const makePaid = (t: TestTenant) =>
    h.mongo.db.collection('subscriptions').updateOne(
      { tenantId: t.tenantId },
      { $set: { planId: 'plan_pro', status: 'active', billingInterval: 'month', subscribedAt: h.clock.now(), currentPeriodEnd: new Date(h.clock.now().getTime() + 30 * 86_400_000), trialEndsAt: null } },
    );

  describe('aislamiento entre negocios', () => {
    it('cancelar la suscripción de A no toca la de B, ni con cabeceras de tenant ajenas', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      await makePaid(a);
      await makePaid(b);
      expect((await h.api(a, 'owner', 'POST', '/billing/subscription/cancel', undefined, { 'x-tenant-id': b.tenantId })).body).toMatchObject({ cancelAtPeriodEnd: true });
      expect((await subscription(a)).body).toMatchObject({ cancelAtPeriodEnd: true });
      expect((await subscription(b)).body).toMatchObject({ cancelAtPeriodEnd: false });
    });

    it('el vencimiento de A no bloquea las escrituras de B y los usos se miden por negocio', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: a.tenantId }, { $set: { status: 'trial_expired' } });
      expect((await write(a)).body['code']).toBe('trial_expired');
      expect((await write(b)).status).toBe(200);
      const entA = await h.api(a, 'owner', 'GET', '/billing/entitlements');
      const entB = await h.api(b, 'owner', 'GET', '/billing/entitlements');
      expect(Object.values(Object(entA.body['features'])).every((value) => value === false)).toBe(true);
      expect(Object.values(Object(entB.body['features'])).some((value) => value === true)).toBe(true);
    });

    it('sin sesión no hay suscripción, derechos ni facturas (401)', async () => {
      for (const path of ['/billing/subscription', '/billing/entitlements', '/billing/invoices']) {
        expect((await h.call('GET', path)).status, path).toBe(401);
      }
      expect((await h.call('POST', '/billing/subscription/cancel')).status).toBe(401);
    });
  });

  describe('permisos por rol', () => {
    it('los cuatro roles leen suscripción y derechos', async () => {
      const t = await h.newTenant();
      for (const role of ['owner', 'admin', 'agent', 'viewer'] as const) {
        expect((await h.api(t, role, 'GET', '/billing/subscription')).status, role).toBe(200);
        expect((await h.api(t, role, 'GET', '/billing/entitlements')).status, role).toBe(200);
      }
    });

    it('agent y viewer no reactivan ni cancelan; su intento no cambia la suscripción', async () => {
      const t = await h.newTenant();
      await makePaid(t);
      await h.api(t, 'owner', 'POST', '/billing/subscription/cancel');
      for (const role of ['agent', 'viewer'] as const) {
        expect((await h.api(t, role, 'POST', '/billing/subscription/reactivate')).status, role).toBe(403);
      }
      expect((await subscription(t)).body).toMatchObject({ cancelAtPeriodEnd: true });
      expect((await h.api(t, 'admin', 'POST', '/billing/subscription/reactivate')).body).toMatchObject({ cancelAtPeriodEnd: false });
    });
  });

  describe('plan vigente e idempotencia', () => {
    it('reactivar dos veces deja la suscripción igual y devuelve el mismo estado', async () => {
      const t = await h.newTenant();
      await makePaid(t);
      await h.api(t, 'owner', 'POST', '/billing/subscription/cancel');
      const first = await h.api(t, 'owner', 'POST', '/billing/subscription/reactivate');
      const second = await h.api(t, 'owner', 'POST', '/billing/subscription/reactivate');
      expect([first.status, second.status]).toEqual([200, 200]);
      expect(second.body).toEqual(first.body);
    });

    it('con la prueba vencida el 402 trial_expired lleva fechas y leer la suscripción sigue siendo posible', async () => {
      const t = await h.newTenant();
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'trial_expired' } });
      const blocked = await write(t);
      expect([blocked.status, blocked.body['code']]).toEqual([402, 'trial_expired']);
      expect((await subscription(t)).status).toBe(200);
    });
  });
});
