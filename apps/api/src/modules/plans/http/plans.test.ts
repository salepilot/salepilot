import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestTenant } from '../../../testing/harness.js';

const DAY_MIN = 24 * 60;

describe('planes, prueba gratuita y accesos (API completa, Mongo en memoria)', { timeout: 180_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const subscription = (t: TestTenant) => h.api(t, 'owner', 'GET', '/billing/subscription');
  const entitlements = (t: TestTenant) => h.api(t, 'owner', 'GET', '/billing/entitlements');
  /** Una escritura cualquiera que exige plan vigente. */
  const write = (t: TestTenant) =>
    h.api(t, 'owner', 'PUT', '/store-settings/delivery-options', { items: [{ name: 'Envío', costCop: 1000, estimatedDays: '2 días', isEnabled: true }] });
  const subscriptionDoc = (t: TestTenant) => h.mongo.db.collection('subscriptions').findOne({ tenantId: t.tenantId });
  const makePaid = (t: TestTenant, planId: 'plan_pro' | 'plan_business', interval: 'month' | 'year' = 'month') =>
    h.mongo.db.collection('subscriptions').updateOne(
      { tenantId: t.tenantId },
      { $set: { planId, status: 'active', billingInterval: interval, subscribedAt: h.clock.now(), currentPeriodEnd: new Date(h.clock.now().getTime() + 30 * DAY_MIN * 60_000), trialEndsAt: null } },
    );

  describe('catálogo de planes', () => {
    it('lista los tres planes con precios y cualquier rol puede verla', async () => {
      const t = await h.newTenant();
      for (const role of ['owner', 'admin', 'agent', 'viewer'] as const) {
        const response = await h.api(t, role, 'GET', '/billing/plans');
        expect(response.status).toBe(200);
        const items = Array.isArray(response.body['items']) ? response.body['items'].map((item) => Object(item)) : [];
        expect(items.map((plan) => plan['id'])).toEqual(['plan_free', 'plan_pro', 'plan_business']);
      }
    });

    it('sin sesión no se ve nada de un negocio (401)', async () => {
      expect((await h.call('GET', '/billing/subscription')).status).toBe(401);
    });
  });

  describe('prueba gratuita', () => {
    it('nace en prueba de 3 días contados desde la hora del servidor y cada negocio tiene la suya', async () => {
      const t = await h.newTenant();
      const view = await subscription(t);
      expect(view.status).toBe(200);
      expect(view.body).toMatchObject({ plan: 'free', status: 'trialing', cancelAtPeriodEnd: false, billingInterval: null, priceCop: null });
      const ends = new Date(String(view.body['trialEndsAt'])).getTime();
      expect(ends - h.clock.now().getTime()).toBe(3 * DAY_MIN * 60_000);
      expect(view.body['serverTime']).toBe(h.clock.now().toISOString());

      h.clock.advanceMinutes(DAY_MIN);
      const later = await h.newTenant();
      const laterEnds = new Date(String((await subscription(later)).body['trialEndsAt'])).getTime();
      expect(laterEnds - ends).toBe(DAY_MIN * 60_000);
    });

    it('durante la prueba están todas las funciones, con los límites del plan gratuito, y se mide el uso', async () => {
      const t = await h.newTenant({ users: true });
      const view = await entitlements(t);
      expect(view.status).toBe(200);
      const features = Object(view.body['features']);
      expect(Object.values(features).every((value) => value === true)).toBe(true);
      expect(view.body['limits']).toMatchObject({ seats: 5, channels: 2, messages_month: 500 });
      expect(view.body['usage']).toMatchObject({ seats: 4 });
    });

    it('el servidor decide el vencimiento con su reloj: vencida, solo se lee y escribir da 402 trial_expired con fechas', async () => {
      const t = await h.newTenant();
      expect((await write(t)).status).toBe(200);
      h.clock.advanceMinutes(3 * DAY_MIN + 1);
      const view = await subscription(t);
      expect(view.body).toMatchObject({ status: 'trial_expired' });
      expect(new Date(String(view.body['dataRetentionEndsAt'])).getTime() - new Date(String(view.body['trialEndsAt'])).getTime()).toBe(90 * DAY_MIN * 60_000);

      const blocked = await write(t);
      expect([blocked.status, blocked.body['code']]).toEqual([402, 'trial_expired']);
      expect(blocked.body['details']).toHaveProperty('dataRetentionEndsAt');
      expect((await h.api(t, 'owner', 'GET', '/store-settings/delivery-options')).status).toBe(200);

      const ent = await entitlements(t);
      expect(Object.values(Object(ent.body['features'])).every((value) => value === false)).toBe(true);
    });

    it('un cliente no puede alargarla: ninguna cabecera cambia el estado', async () => {
      const t = await h.newTenant();
      h.clock.advanceMinutes(4 * DAY_MIN);
      const response = await h.api(t, 'owner', 'GET', '/billing/subscription', undefined, { date: new Date(0).toUTCString(), 'x-client-time': new Date(0).toISOString() });
      expect(response.body['status']).toBe('trial_expired');
    });

    it('un negocio sin suscripción guardada recibe su prueba, una sola vez', async () => {
      const t = await h.newTenant();
      await h.mongo.db.collection('subscriptions').deleteMany({ tenantId: t.tenantId });
      const [a, b] = await Promise.all([subscription(t), subscription(t)]);
      expect(a.body['status']).toBe('trialing');
      expect(b.body['trialEndsAt']).toBe(a.body['trialEndsAt']);
      expect(await h.mongo.db.collection('subscriptions').countDocuments({ tenantId: t.tenantId })).toBe(1);
    });
  });

  describe('plan de pago', () => {
    it('Pro activo: sus límites y funciones, y el precio de lanzamiento con el aumento pactado a la vista', async () => {
      const t = await h.newTenant();
      await makePaid(t, 'plan_pro');
      const view = await subscription(t);
      expect(view.body).toMatchObject({ plan: 'pro', status: 'active', billingInterval: 'month' });
      expect(Number(view.body['priceCop'])).toBeGreaterThan(0);
      expect(Number(view.body['nextPriceCop'])).toBeGreaterThan(Number(view.body['priceCop']));
      expect(view.body['priceChangesAt']).not.toBeNull();
      expect((await entitlements(t)).body['limits']).toMatchObject({ seats: 10, channels: 5 });
      expect((await write(t)).status).toBe(200);
    });

    it('pasados los meses de lanzamiento, rige el precio regular', async () => {
      const t = await h.newTenant();
      await makePaid(t, 'plan_pro');
      const launch = Number((await subscription(t)).body['priceCop']);
      h.clock.advanceMinutes(100 * DAY_MIN);
      const regular = await subscription(t);
      expect(Number(regular.body['priceCop'])).toBeGreaterThan(launch);
      expect(regular.body['nextPriceCop']).toBeNull();
    });

    it('con pago atrasado sigue pudiendo escribir; cancelada, no', async () => {
      const t = await h.newTenant();
      await makePaid(t, 'plan_pro');
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'past_due' } });
      expect((await write(t)).status).toBe(200);
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'canceled' } });
      expect((await write(t)).status).toBe(402);
    });

    it('cancelar es de owner y admin, exige un plan de pago y es idempotente; reactivar lo deshace', async () => {
      const t = await h.newTenant();
      const noPlan = await h.api(t, 'owner', 'POST', '/billing/subscription/cancel');
      expect([noPlan.status, noPlan.body['code']]).toEqual([409, 'no_paid_subscription']);
      await makePaid(t, 'plan_business', 'year');

      for (const role of ['agent', 'viewer'] as const) expect((await h.api(t, role, 'POST', '/billing/subscription/cancel')).status).toBe(403);
      expect((await h.api(t, 'admin', 'POST', '/billing/subscription/cancel')).body).toMatchObject({ cancelAtPeriodEnd: true });
      expect((await h.api(t, 'owner', 'POST', '/billing/subscription/cancel')).body).toMatchObject({ cancelAtPeriodEnd: true });
      expect((await subscription(t)).body).toMatchObject({ cancelAtPeriodEnd: true, status: 'active' });
      expect((await h.api(t, 'owner', 'POST', '/billing/subscription/reactivate')).body).toMatchObject({ cancelAtPeriodEnd: false });
      expect((await subscriptionDoc(t))?.['cancelAtPeriodEnd']).toBe(false);
    });

    it('capacidades: el servidor dice qué puede hacer el negocio (cancelar, reactivar, cambiar de plan)', async () => {
      const t = await h.newTenant();
      const trial = (await subscription(t)).body['capabilities'];
      expect(trial).toEqual({
        canCancel: false,
        canReactivate: false,
        planChange: { mode: 'checkout', targets: [{ plan: 'pro', effect: 'immediate' }, { plan: 'business', effect: 'immediate' }] },
      });

      await makePaid(t, 'plan_business');
      expect((await subscription(t)).body['capabilities']).toEqual({
        canCancel: true,
        canReactivate: false,
        planChange: { mode: 'in_place', targets: [{ plan: 'pro', effect: 'period_end' }] },
      });

      await h.api(t, 'owner', 'POST', '/billing/subscription/cancel');
      expect((await subscription(t)).body['capabilities']).toMatchObject({ canCancel: false, canReactivate: true });
    });

    it('los cobros con la pasarela aún no existen: 503 claro, sin simular, y solo owner y admin llegan a ellos', async () => {
      const t = await h.newTenant();
      for (const path of ['/billing/checkout-sessions', '/billing/portal-sessions', '/billing/subscription/change-plan']) {
        const response = await h.api(t, 'owner', 'POST', path, { plan: 'pro', interval: 'month' });
        expect([422, 503]).toContain(response.status);
        if (response.status === 503) expect(response.body['code']).toBe('service_unavailable');
      }
      expect((await h.api(t, 'viewer', 'POST', '/billing/checkout-sessions', { plan: 'pro', interval: 'month' })).status).toBe(403);
    });

    it('las facturas están vacías (de verdad) y solo owner y admin las ven', async () => {
      const t = await h.newTenant();
      const list = await h.api(t, 'admin', 'GET', '/billing/invoices');
      expect(list.body).toMatchObject({ items: [], nextCursor: null });
      expect((await h.api(t, 'agent', 'GET', '/billing/invoices')).status).toBe(403);
    });
  });

  it('cada negocio ve solo su suscripción', async () => {
    const a = await h.newTenant();
    const b = await h.newTenant();
    await makePaid(a, 'plan_business');
    expect((await subscription(a)).body['plan']).toBe('business');
    expect((await subscription(b)).body['plan']).toBe('free');
  });
});
