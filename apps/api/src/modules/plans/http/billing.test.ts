import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { integritySignature } from '../../../shared/wompi/signing.js';
import { BILLING_KEYS, startHarness, type ApiResult, type Harness, type TestTenant } from '../../../testing/harness.js';
import { BILLING_POLICY } from '../domain/catalog.js';
import { addMonths } from '../domain/periods.js';

const DAY_MIN = 24 * 60;

describe('cobro de suscripciones con la pasarela de la plataforma (API completa, Mongo en memoria, Wompi simulado)', { timeout: 180_000 }, () => {
  let h: Harness;
  let counter = 0;

  beforeAll(async () => {
    h = await startHarness({ billing: true });
  });
  afterAll(async () => {
    await h.stop();
  });

  const key = (): string => `idem_${(counter += 1)}_${h.clock.now().getTime()}`;
  const subscription = async (t: TestTenant) => (await h.api(t, 'owner', 'GET', '/billing/subscription')).body;
  const invoices = async (t: TestTenant) => {
    const items = (await h.api(t, 'owner', 'GET', '/billing/invoices')).body['items'];
    return Array.isArray(items) ? items.map((item) => Object(item)) : [];
  };
  const checkout = (t: TestTenant, body: Record<string, unknown>, idempotencyKey = key(), role: 'owner' | 'admin' | 'agent' | 'viewer' = 'owner') =>
    h.api(t, role, 'POST', '/billing/checkout-sessions', body, { 'Idempotency-Key': idempotencyKey });
  const change = (t: TestTenant, planId: string, idempotencyKey = key()) =>
    h.api(t, 'owner', 'POST', '/billing/subscription/change-plan', { planId }, { 'Idempotency-Key': idempotencyKey });
  const urlOf = (response: ApiResult): URL => new URL(String(response.body['url'] ?? response.body['checkoutUrl']));
  const referenceOf = (url: URL): string => url.searchParams.get('reference') ?? '';
  const amountOf = (url: URL): number => Number(url.searchParams.get('amount-in-cents'));
  const write = (t: TestTenant) =>
    h.api(t, 'owner', 'PUT', '/store-settings/delivery-options', { items: [{ name: 'Envío', costCop: 1000, estimatedDays: '2 días', isEnabled: true }] });

  /** La pasarela registra la transacción y avisa por el webhook, como lo hace Wompi. */
  const pay = async (url: URL, status = 'APPROVED', transactionId = `tx_${(counter += 1)}`) => {
    const reference = referenceOf(url);
    const amountCents = amountOf(url);
    h.sim.transactions.set(transactionId, { status, reference, amountCents, currency: 'COP' });
    return { transactionId, response: await h.billingWebhook({ transactionId, status, reference, amountCents }) };
  };

  /** Contrata y paga un plan: deja el negocio con suscripción activa. */
  const subscribe = async (t: TestTenant, planId: 'plan_pro' | 'plan_business', interval: 'month' | 'year' = 'month') => {
    const url = urlOf(await checkout(t, { planId, interval }));
    const paid = await pay(url);
    expect(paid.response.status).toBe(200);
    return { url, ...paid };
  };

  describe('contratar', () => {
    it('crea el cobro firmado con el precio de lanzamiento y el plan solo se activa por el webhook', async () => {
      const t = await h.newTenant();
      const response = await checkout(t, { planId: 'plan_pro', interval: 'month' });
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ amountCop: 91_000 });
      const url = urlOf(response);
      expect(url.host).toBe('checkout.wompi.co');
      expect(url.searchParams.get('public-key')).toBe(BILLING_KEYS.publicKey);
      expect(url.searchParams.get('currency')).toBe('COP');
      expect(amountOf(url)).toBe(91_000 * 100);
      expect(url.searchParams.get('signature:integrity')).toBe(
        integritySignature({
          reference: referenceOf(url),
          amountCents: amountOf(url),
          currency: 'COP',
          expirationTime: url.searchParams.get('expiration-time') ?? '',
          integritySecret: BILLING_KEYS.integritySecret,
        }),
      );
      expect(url.searchParams.get('redirect-url')).toBe(`http://localhost:3000/subscription?checkout=${referenceOf(url)}`);
      // Volver del navegador no activa nada: sigue en prueba hasta que la pasarela lo confirme.
      expect(await subscription(t)).toMatchObject({ plan: 'free', status: 'trialing' });
      expect(await invoices(t)).toMatchObject([{ status: 'open', amountCop: 91_000 }]);

      const { response: webhook } = await pay(url);
      expect(webhook.body).toMatchObject({ received: true, result: 'applied' });
      const view = await subscription(t);
      expect(view).toMatchObject({ plan: 'pro', status: 'active', billingInterval: 'month', priceCop: 91_000, cancelAtPeriodEnd: false });
      expect(view['currentPeriodEnd']).toBe(addMonths(h.clock.now(), 1).toISOString());
      expect(await invoices(t)).toMatchObject([{ status: 'paid', amountCop: 91_000 }]);
    });

    it('el plan anual cobra el primer año con lanzamiento y descuento', async () => {
      const t = await h.newTenant();
      const url = urlOf(await checkout(t, { planId: 'plan_business', interval: 'year' }));
      expect(amountOf(url)).toBe(Math.round((3 * 260_000 + 9 * 390_000) * 0.8) * 100);
      await pay(url);
      expect((await subscription(t))['currentPeriodEnd']).toBe(addMonths(h.clock.now(), 12).toISOString());
    });

    it('el acceso pagado sobrevive a la prueba que habría vencido', async () => {
      const t = await h.newTenant();
      await subscribe(t, 'plan_pro');
      h.clock.advanceMinutes(4 * DAY_MIN);
      expect((await subscription(t))['status']).toBe('active');
      expect((await write(t)).status).toBe(200);
    });

    it('solo owner y admin; el plan debe ser de pago; la clave de idempotencia es obligatoria', async () => {
      const t = await h.newTenant();
      for (const role of ['agent', 'viewer'] as const) expect((await checkout(t, { planId: 'plan_pro' }, key(), role)).status).toBe(403);
      expect((await checkout(t, { planId: 'plan_free' })).status).toBe(422);
      expect((await checkout(t, { planId: 'plan_inexistente' })).status).toBe(422);
      expect([400, 422]).toContain((await h.api(t, 'owner', 'POST', '/billing/checkout-sessions', { planId: 'plan_pro' })).status);
      expect((await checkout(t, { planId: 'plan_pro' }, key(), 'admin')).status).toBe(200);
    });
  });

  describe('idempotencia', () => {
    it('la misma clave y los mismos datos devuelven la misma sesión; con otros datos, 409', async () => {
      const t = await h.newTenant();
      const k = key();
      const first = await checkout(t, { planId: 'plan_pro', interval: 'month' }, k);
      const again = await checkout(t, { planId: 'plan_pro', interval: 'month' }, k);
      expect(again.body['url']).toBe(first.body['url']);
      expect(await h.mongo.db.collection('billing_charges').countDocuments({ tenantId: t.tenantId })).toBe(1);
      const reused = await checkout(t, { planId: 'plan_business', interval: 'month' }, k);
      expect(reused.status).toBe(409);
      expect(reused.body['code']).toBe('idempotency_key_reused');
    });

    it('pedir lo mismo con otra clave no crea otro cobro; pedir otra cosa cierra el anterior', async () => {
      const t = await h.newTenant();
      const first = await checkout(t, { planId: 'plan_pro', interval: 'month' });
      const second = await checkout(t, { planId: 'plan_pro', interval: 'month' });
      expect(second.body['url']).toBe(first.body['url']);
      const other = await checkout(t, { planId: 'plan_business', interval: 'month' });
      expect(other.body['url']).not.toBe(first.body['url']);
      const docs = await h.mongo.db.collection('billing_charges').find({ tenantId: t.tenantId }).toArray();
      expect(docs.filter((doc) => doc['status'] === 'pending')).toHaveLength(1);
      expect(docs.filter((doc) => doc['status'] === 'expired')).toHaveLength(1);
    });

    it('dos peticiones simultáneas crean un solo cobro', async () => {
      const t = await h.newTenant();
      const [a, b] = await Promise.all([checkout(t, { planId: 'plan_pro', interval: 'month' }), checkout(t, { planId: 'plan_pro', interval: 'month' })]);
      expect([a.status, b.status]).toEqual([200, 200]);
      expect(a.body['url']).toBe(b.body['url']);
      expect(await h.mongo.db.collection('billing_charges').countDocuments({ tenantId: t.tenantId })).toBe(1);
    });
  });

  describe('webhook', () => {
    it('sin firma válida: 401 y no se toca nada', async () => {
      const t = await h.newTenant();
      const url = urlOf(await checkout(t, { planId: 'plan_pro' }));
      const reference = referenceOf(url);
      h.sim.transactions.set('tx_bad', { status: 'APPROVED', reference, amountCents: amountOf(url), currency: 'COP' });
      const event = { transactionId: 'tx_bad', status: 'APPROVED', reference, amountCents: amountOf(url) };
      expect((await h.billingWebhook({ ...event, eventsSecret: 'otro_secreto_cualquiera' })).status).toBe(401);
      expect((await h.billingWebhook(event, { checksumHeader: 'deadbeef' })).status).toBe(401);
      expect((await h.billingWebhook(event, { rawBody: '{"event":"transaction.updated"}' })).status).toBe(400);
      expect((await h.billingWebhook(event, { rawBody: 'no es json' })).status).toBe(400);
      expect((await subscription(t))['status']).toBe('trialing');
    });

    it('una referencia desconocida o un monto distinto se ignoran con 200 (Wompi no reintenta)', async () => {
      const t = await h.newTenant();
      const url = urlOf(await checkout(t, { planId: 'plan_pro' }));
      expect((await h.billingWebhook({ transactionId: 'tx_x', status: 'APPROVED', reference: 'SP-noexiste', amountCents: 100 })).body['result']).toBe('ignored');
      const reference = referenceOf(url);
      h.sim.transactions.set('tx_m', { status: 'APPROVED', reference, amountCents: 100, currency: 'COP' });
      expect((await h.billingWebhook({ transactionId: 'tx_m', status: 'APPROVED', reference, amountCents: 100 })).body['result']).toBe('ignored');
      expect((await subscription(t))['status']).toBe('trialing');
    });

    it('si la pasarela no confirma la transacción, no se activa; si está caída, 503 para que reintente', async () => {
      const t = await h.newTenant();
      const url = urlOf(await checkout(t, { planId: 'plan_pro' }));
      const reference = referenceOf(url);
      // La pasarela no conoce la transacción que dice el evento.
      const event = { transactionId: 'tx_fantasma', status: 'APPROVED', reference, amountCents: amountOf(url) };
      expect((await h.billingWebhook(event)).body['result']).toBe('ignored');
      expect((await subscription(t))['status']).toBe('trialing');
      // La pasarela confirma otro estado.
      h.sim.transactions.set('tx_fantasma', { status: 'DECLINED', reference, amountCents: amountOf(url), currency: 'COP' });
      expect((await h.billingWebhook(event)).body['result']).toBe('ignored');
      expect((await subscription(t))['status']).toBe('trialing');
      h.sim.transactions.set('tx_fantasma', { status: 'APPROVED', reference, amountCents: amountOf(url), currency: 'COP' });
      h.sim.down = true;
      expect((await h.billingWebhook(event)).status).toBe(503);
      h.sim.down = false;
      expect((await subscription(t))['status']).toBe('trialing');
      expect((await h.billingWebhook(event)).body['result']).toBe('applied');
      expect((await subscription(t))['status']).toBe('active');
    });

    it('repetir un evento aprobado, o dos a la vez, no extiende el periodo dos veces', async () => {
      const t = await h.newTenant();
      const url = urlOf(await checkout(t, { planId: 'plan_pro' }));
      const reference = referenceOf(url);
      h.sim.transactions.set('tx_r', { status: 'APPROVED', reference, amountCents: amountOf(url), currency: 'COP' });
      const event = { transactionId: 'tx_r', status: 'APPROVED', reference, amountCents: amountOf(url) };
      await Promise.all([h.billingWebhook(event), h.billingWebhook(event)]);
      await h.billingWebhook(event);
      expect((await subscription(t))['currentPeriodEnd']).toBe(addMonths(h.clock.now(), 1).toISOString());
      expect(await invoices(t)).toHaveLength(1);
    });

    it('tras un rechazo se puede pagar con la misma referencia; un rechazo tardío no desaprueba un pago', async () => {
      const t = await h.newTenant();
      const url = urlOf(await checkout(t, { planId: 'plan_pro' }));
      await pay(url, 'DECLINED', 'tx_1');
      expect(await invoices(t)).toMatchObject([{ status: 'failed' }]);
      expect((await subscription(t))['status']).toBe('trialing');
      await pay(url, 'APPROVED', 'tx_2');
      expect((await subscription(t))['status']).toBe('active');
      await pay(url, 'DECLINED', 'tx_3');
      expect((await subscription(t))['status']).toBe('active');
      expect(await invoices(t)).toMatchObject([{ status: 'paid' }]);
    });

    it('la anulación de la transacción pagada termina la suscripción y el cobro queda reembolsado', async () => {
      const t = await h.newTenant();
      const { url, transactionId } = await subscribe(t, 'plan_pro');
      await pay(url, 'VOIDED', transactionId);
      expect((await subscription(t))['status']).toBe('canceled');
      expect((await write(t)).status).toBe(402);
      expect(await invoices(t)).toMatchObject([{ status: 'refunded' }]);
    });
  });

  describe('renovar y vencer', () => {
    it('antes de la ventana de renovación el periodo está pagado (409); en la ventana se renueva a continuación del vigente', async () => {
      const t = await h.newTenant();
      await subscribe(t, 'plan_pro');
      const early = await checkout(t, { planId: 'plan_pro' });
      expect(early.status).toBe(409);
      expect(early.body['code']).toBe('renewal_not_due');

      const end = new Date(String((await subscription(t))['currentPeriodEnd']));
      h.clock.advanceMinutes(Math.ceil((end.getTime() - h.clock.now().getTime()) / 60_000) - (BILLING_POLICY.renewalWindowDays - 1) * DAY_MIN);
      const url = urlOf(await checkout(t, { planId: 'plan_pro' }));
      await pay(url);
      expect((await subscription(t))['currentPeriodEnd']).toBe(addMonths(end, 1).toISOString());
    });

    it('renovar exige el plan que sigue: otro plan va por «cambiar de plan» (409)', async () => {
      const t = await h.newTenant();
      await subscribe(t, 'plan_pro');
      const end = new Date(String((await subscription(t))['currentPeriodEnd']));
      h.clock.advanceMinutes(Math.ceil((end.getTime() - h.clock.now().getTime()) / 60_000) - DAY_MIN);
      const mismatch = await checkout(t, { planId: 'plan_business' });
      expect(mismatch.status).toBe(409);
      expect(mismatch.body['code']).toBe('plan_mismatch');
    });

    it('vence el periodo sin pagar: gracia con acceso completo, luego solo lectura; pagar lo reactiva', async () => {
      const t = await h.newTenant();
      await subscribe(t, 'plan_pro');
      const end = new Date(String((await subscription(t))['currentPeriodEnd']));
      h.clock.advanceMinutes(Math.ceil((end.getTime() - h.clock.now().getTime()) / 60_000) + 60);

      const grace = await subscription(t);
      expect(grace['status']).toBe('past_due');
      expect(grace['gracePeriodEndsAt']).toBe(new Date(end.getTime() + BILLING_POLICY.graceDays * DAY_MIN * 60_000).toISOString());
      expect((await write(t)).status).toBe(200);

      h.clock.advanceMinutes(BILLING_POLICY.graceDays * DAY_MIN);
      expect((await subscription(t))['status']).toBe('canceled');
      expect((await write(t)).status).toBe(402);
      // Cancelar o reactivar una suscripción ya terminada no procede: se vuelve a contratar.
      expect((await h.api(t, 'owner', 'POST', '/billing/subscription/reactivate')).status).toBe(409);

      const url = urlOf(await checkout(t, { planId: 'plan_pro' }));
      await pay(url);
      expect((await subscription(t))).toMatchObject({ status: 'active', plan: 'pro' });
      expect((await subscription(t))['currentPeriodEnd']).toBe(addMonths(h.clock.now(), 1).toISOString());
      expect((await write(t)).status).toBe(200);
    });

    it('con la cancelación programada, al vencer termina sin gracia', async () => {
      const t = await h.newTenant();
      await subscribe(t, 'plan_pro');
      await h.api(t, 'owner', 'POST', '/billing/subscription/cancel');
      const end = new Date(String((await subscription(t))['currentPeriodEnd']));
      h.clock.advanceMinutes(Math.ceil((end.getTime() - h.clock.now().getTime()) / 60_000) + 60);
      expect((await subscription(t))['status']).toBe('canceled');
    });
  });

  describe('cambiar de plan', () => {
    it('una bajada se programa para el fin del periodo, sin cobro, y se puede cancelar', async () => {
      const t = await h.newTenant();
      await subscribe(t, 'plan_business');
      const view = await subscription(t);
      const down = await change(t, 'plan_pro');
      expect(down.status).toBe(200);
      expect(down.body).toMatchObject({ mode: 'period_end', effectiveAt: view['currentPeriodEnd'], checkoutUrl: null, amountCop: null });
      expect(await subscription(t)).toMatchObject({ plan: 'business', pendingPlan: 'pro', pendingChangeAt: view['currentPeriodEnd'] });
      // Pedir el plan actual cancela la bajada.
      expect((await change(t, 'plan_business')).body).toMatchObject({ mode: 'immediate', checkoutUrl: null });
      expect(await subscription(t)).toMatchObject({ pendingPlan: null });
    });

    it('al renovar con una bajada programada se renueva el plan de destino', async () => {
      const t = await h.newTenant();
      await subscribe(t, 'plan_business');
      await change(t, 'plan_pro');
      const end = new Date(String((await subscription(t))['currentPeriodEnd']));
      h.clock.advanceMinutes(Math.ceil((end.getTime() - h.clock.now().getTime()) / 60_000) + 60);
      expect((await checkout(t, { planId: 'plan_business' })).status).toBe(409);
      await pay(urlOf(await checkout(t, { planId: 'plan_pro' })));
      expect(await subscription(t)).toMatchObject({ plan: 'pro', pendingPlan: null, status: 'active' });
    });

    it('una subida cobra la diferencia del periodo en curso y el plan rige cuando se confirma el pago', async () => {
      const t = await h.newTenant();
      await subscribe(t, 'plan_pro');
      const before = await subscription(t);
      h.clock.advanceMinutes(15 * DAY_MIN);
      const up = await change(t, 'plan_business');
      expect(up.status).toBe(200);
      expect(up.body['mode']).toBe('immediate');
      const amount = Number(up.body['amountCop']);
      expect(amount).toBeGreaterThan(0);
      expect(amount).toBeLessThan(260_000 - 91_000);
      const url = new URL(String(up.body['checkoutUrl']));
      expect(amountOf(url)).toBe(amount * 100);
      // Hasta que la pasarela confirme, el plan no cambia.
      expect(await subscription(t)).toMatchObject({ plan: 'pro' });
      await pay(url);
      const after = await subscription(t);
      expect(after).toMatchObject({ plan: 'business', status: 'active' });
      expect(after['currentPeriodEnd']).toBe(before['currentPeriodEnd']);
    });

    it('no hay nada que cambiar sin una suscripción de pago, ni al mismo plan', async () => {
      const trial = await h.newTenant();
      expect((await change(trial, 'plan_pro')).status).toBe(409);
      const t = await h.newTenant();
      await subscribe(t, 'plan_pro');
      const same = await change(t, 'plan_pro');
      expect(same.status).toBe(409);
      expect(same.body['code']).toBe('same_plan');
      expect((await change(t, 'plan_free')).status).toBe(422);
      expect((await h.api(t, 'viewer', 'POST', '/billing/subscription/change-plan', { planId: 'plan_business' }, { 'Idempotency-Key': key() })).status).toBe(403);
    });
  });

  describe('trabajos programados', () => {
    it('cierra los cobros pendientes vencidos y no los lista como cobros', async () => {
      const t = await h.newTenant();
      await checkout(t, { planId: 'plan_pro' });
      expect(await invoices(t)).toHaveLength(1);
      h.clock.advanceMinutes(BILLING_POLICY.linkTtlMinutes + 1);
      const run = await h.runJob('billing-expire-charges');
      expect(run.status).toBe(200);
      expect(Number(Object(run.body['result'])['expired'])).toBeGreaterThanOrEqual(1);
      expect(await invoices(t)).toHaveLength(0);
    });

    it('avisa la renovación por correo una sola vez por vencimiento, a owner y admin', async () => {
      const t = await h.newTenant({ users: true });
      await subscribe(t, 'plan_pro');
      const end = new Date(String((await subscription(t))['currentPeriodEnd']));
      const notices = () => h.mails.filter((mail) => mail.kind === 'platform-notice');
      await h.runJob('billing-renewal-notices');
      expect(notices()).toHaveLength(0);

      h.clock.advanceMinutes(Math.ceil((end.getTime() - h.clock.now().getTime()) / 60_000) - 2 * DAY_MIN);
      await h.runJob('billing-renewal-notices');
      const sent = notices();
      expect(sent.map((mail) => mail.to).sort()).toEqual([t.emails.admin, t.emails.owner].sort());
      expect(sent[0]?.subject).toContain('vence');
      expect(sent[0]?.text).not.toContain('checkout.wompi.co');
      await h.runJob('billing-renewal-notices');
      expect(notices()).toHaveLength(sent.length);

      // Vencido y en gracia: un aviso nuevo, distinto, una sola vez.
      expect(sent).toHaveLength(2);
    });
  });
});
