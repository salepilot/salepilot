import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { integritySignature } from '../domain/rules.js';
import { WOMPI_KEYS, connectWompi, startHarness, type Harness, type TestTenant } from '../../../testing/harness.js';

describe('cobros en línea: enlace, webhook y expiración', { timeout: 120_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });
  beforeEach(() => {
    h.sim.reset();
  });

  const connected = async (): Promise<TestTenant> => {
    const tenant = await h.newTenant();
    expect((await connectWompi(h, tenant)).status).toBe(200);
    return tenant;
  };

  const orderDoc = (id: string) => h.docById('orders', id);
  const attempts = (tenantId: string, filter: object = {}) => h.mongo.db.collection('payment_attempts').find({ tenantId, ...filter }).toArray();
  const incidents = (tenantId: string) => h.mongo.db.collection('payment_incidents').find({ tenantId }).toArray();
  const contactDoc = (id: string) => h.docById('contacts', id);

  /** Pedido con enlace de pago: devuelve lo que Wompi vería. */
  const withLink = async (tenant: TestTenant, totalCop = 199_000) => {
    const order = await h.seedOrder(tenant.tenantId, { totalCop });
    const link = await h.api(tenant, 'owner', 'POST', `/orders/${order.id}/payment-link`);
    expect(link.status).toBe(201);
    const url = new URL(String(link.body['url']));
    return { order, link, url, reference: url.searchParams.get('reference') ?? '', amountCents: Number(url.searchParams.get('amount-in-cents')) };
  };

  describe('enlace de pago', () => {
    it('lleva el monto en centavos y la firma de integridad correcta', async () => {
      const tenant = await connected();
      const { url, reference, amountCents, link } = await withLink(tenant);
      expect(amountCents).toBe(19_900_000);
      expect(url.searchParams.get('public-key')).toBe(WOMPI_KEYS.publicKey);
      expect(url.searchParams.get('currency')).toBe('COP');
      expect(reference).toMatch(/^PED-\d+-[0-9a-f]{8}$/);
      const expiration = url.searchParams.get('expiration-time') ?? '';
      expect(url.searchParams.get('signature:integrity')).toBe(
        integritySignature({ reference, amountCents, currency: 'COP', expirationTime: expiration, integritySecret: WOMPI_KEYS.integritySecret }),
      );
      expect(new Date(expiration).getTime() - h.clock.now().getTime()).toBe(24 * 60 * 60_000);
      expect(link.body['expiresAt']).toBe(expiration);
    });

    it('no lleva datos personales en la dirección', async () => {
      const tenant = await connected();
      const { link } = await withLink(tenant);
      const text = decodeURIComponent(String(link.body['url']));
      for (const personal of ['Persona de Prueba', '+573000000000', 'Calle 1', 'Bogot']) expect(text).not.toContain(personal);
    });

    it('un solo intento pendiente: pedirlo dos veces devuelve el mismo', async () => {
      const tenant = await connected();
      const first = await withLink(tenant);
      const second = await h.api(tenant, 'owner', 'POST', `/orders/${first.order.id}/payment-link`);
      expect(second.body['url']).toBe(first.link.body['url']);
      expect(await attempts(tenant.tenantId, { status: 'pending' })).toHaveLength(1);
    });

    it('un solo intento pendiente incluso con peticiones concurrentes', async () => {
      const tenant = await connected();
      const order = await h.seedOrder(tenant.tenantId);
      const responses = await Promise.all(Array.from({ length: 6 }, () => h.api(tenant, 'owner', 'POST', `/orders/${order.id}/payment-link`)));
      expect(responses.every((response) => response.status === 201)).toBe(true);
      expect(new Set(responses.map((response) => response.body['url'])).size).toBe(1);
      expect(await attempts(tenant.tenantId, { status: 'pending' })).toHaveLength(1);
    });

    it('pagado, cancelado, contra entrega o sin pasarela no generan enlace', async () => {
      const tenant = await connected();
      const paid = await h.seedOrder(tenant.tenantId, { paymentStatus: 'paid' });
      const cancelled = await h.seedOrder(tenant.tenantId, { orderStatus: 'cancelled' });
      const cod = await h.seedOrder(tenant.tenantId, { paymentStatus: 'pay_on_delivery', paymentMethodKind: 'cash_on_delivery' });
      const rejectedPaid = await h.api(tenant, 'owner', 'POST', `/orders/${paid.id}/payment-link`);
      expect([rejectedPaid.status, rejectedPaid.body['code']]).toEqual([409, 'already_paid']);
      for (const order of [cancelled, cod]) {
        const response = await h.api(tenant, 'owner', 'POST', `/orders/${order.id}/payment-link`);
        expect([response.status, response.body['code']]).toEqual([409, 'order_not_eligible']);
      }
      expect(await attempts(tenant.tenantId)).toHaveLength(0);

      const bare = await h.newTenant();
      const orderWithoutGateway = await h.seedOrder(bare.tenantId);
      const noGateway = await h.api(bare, 'owner', 'POST', `/orders/${orderWithoutGateway.id}/payment-link`);
      expect([noGateway.status, noGateway.body['code']]).toEqual([422, 'payment_not_configured']);
    });

    it('owner, admin y agent lo piden; viewer no', async () => {
      const tenant = await connected();
      const order = await h.seedOrder(tenant.tenantId);
      expect((await h.api(tenant, 'viewer', 'POST', `/orders/${order.id}/payment-link`)).status).toBe(403);
      for (const role of ['owner', 'admin', 'agent'] as const) {
        expect((await h.api(tenant, role, 'POST', `/orders/${order.id}/payment-link`)).status).toBe(201);
      }
    });

    it('cancelar el pedido cierra su cobro pendiente', async () => {
      const tenant = await connected();
      const { order } = await withLink(tenant);
      const cancelled = await h.api(tenant, 'owner', 'PATCH', `/orders/${order.id}/status`, { orderStatus: 'cancelled', fromStatus: 'pending_confirmation', cancelReason: 'Prueba' });
      expect(cancelled.status).toBe(200);
      expect(await attempts(tenant.tenantId, { status: 'pending' })).toHaveLength(0);
    });
  });

  describe('webhook', () => {
    it('firma inválida: 401 y no toca nada', async () => {
      const tenant = await connected();
      const { order, reference, amountCents } = await withLink(tenant);
      const wrong = await h.webhook(tenant.tenantId, { transactionId: 'trx_1', status: 'APPROVED', reference, amountCents, eventsSecret: 'otro-secreto' });
      expect(wrong.status).toBe(401);
      expect((await h.webhook(tenant.tenantId, { transactionId: 'trx_1', status: 'APPROVED', reference, amountCents }, { checksumHeader: 'f'.repeat(64) })).status).toBe(401);
      expect((await orderDoc(order.id))?.['paymentStatus']).toBe('pending');
      expect(await attempts(tenant.tenantId, { status: 'pending' })).toHaveLength(1);
      expect(await incidents(tenant.tenantId)).toHaveLength(0);
      expect(h.sim.callsTo('/transactions/')).toHaveLength(0);
    });

    it('un negocio desconocido o sin pasarela responde 401 igual', async () => {
      const bare = await h.newTenant();
      expect((await h.webhook(bare.tenantId, { transactionId: 't', status: 'APPROVED', reference: 'r', amountCents: 1 })).status).toBe(401);
      expect((await h.webhook('ten_no_existe', { transactionId: 't', status: 'APPROVED', reference: 'r', amountCents: 1 })).status).toBe(401);
    });

    it('JSON inválido da 400 y un cuerpo de más de 64 KB se rechaza', async () => {
      const tenant = await connected();
      expect((await h.webhook(tenant.tenantId, { transactionId: 't', status: 'APPROVED', reference: 'r', amountCents: 1 }, { rawBody: '{roto' })).status).toBe(400);
      const big = JSON.stringify({ relleno: 'x'.repeat(70 * 1024) });
      expect((await h.webhook(tenant.tenantId, { transactionId: 't', status: 'APPROVED', reference: 'r', amountCents: 1 }, { rawBody: big })).status).toBe(413);
    });

    it('APPROVED confirmado por la pasarela: pedido pagado y totales del contacto', async () => {
      const tenant = await connected();
      const { order, reference, amountCents } = await withLink(tenant);
      h.sim.transactions.set('trx_ok', { status: 'APPROVED', reference, amountCents, currency: 'COP' });
      const response = await h.webhook(tenant.tenantId, { transactionId: 'trx_ok', status: 'APPROVED', reference, amountCents });
      expect(response.status).toBe(200);
      expect(response.body['result']).toBe('applied');
      const doc = await orderDoc(order.id);
      expect(doc).toMatchObject({ paymentStatus: 'paid', paymentReference: reference, paymentMethodKind: 'hosted_redirect' });
      expect(doc?.['paidAt']).toEqual(h.clock.now());
      expect(await contactDoc(order.contactId)).toMatchObject({ totalOrdersCount: 1, totalSpentCop: 199_000 });
      expect(await attempts(tenant.tenantId, { status: 'approved' })).toHaveLength(1);
    });

    it('un evento con el monto en pesos (sin multiplicar por 100) no paga el pedido', async () => {
      const tenant = await connected();
      const { order, reference } = await withLink(tenant);
      h.sim.transactions.set('trx_pesos', { status: 'APPROVED', reference, amountCents: 199_000, currency: 'COP' });
      const response = await h.webhook(tenant.tenantId, { transactionId: 'trx_pesos', status: 'APPROVED', reference, amountCents: 199_000 });
      expect(response.body['result']).toBe('ignored');
      expect((await orderDoc(order.id))?.['paymentStatus']).toBe('pending');
      expect((await incidents(tenant.tenantId)).map((incident) => incident['kind'])).toEqual(['amount_mismatch']);
    });

    it('moneda distinta: amount_mismatch y el pedido sigue pendiente', async () => {
      const tenant = await connected();
      const { order, reference, amountCents } = await withLink(tenant);
      await h.webhook(tenant.tenantId, { transactionId: 'trx_usd', status: 'APPROVED', reference, amountCents, currency: 'USD' });
      expect((await orderDoc(order.id))?.['paymentStatus']).toBe('pending');
      expect((await incidents(tenant.tenantId)).map((incident) => incident['kind'])).toEqual(['amount_mismatch']);
    });

    it('sin confirmación de la pasarela no hay paid y queda unconfirmed', async () => {
      const tenant = await connected();
      const { order, reference, amountCents } = await withLink(tenant);
      // La pasarela no conoce la transacción.
      await h.webhook(tenant.tenantId, { transactionId: 'trx_fantasma', status: 'APPROVED', reference, amountCents });
      // La pasarela la conoce con otro estado.
      h.sim.transactions.set('trx_otro', { status: 'DECLINED', reference, amountCents, currency: 'COP' });
      await h.webhook(tenant.tenantId, { transactionId: 'trx_otro', status: 'APPROVED', reference, amountCents });
      expect((await orderDoc(order.id))?.['paymentStatus']).toBe('pending');
      expect((await incidents(tenant.tenantId)).map((incident) => incident['kind'])).toEqual(['unconfirmed', 'unconfirmed']);
    });

    it('con Wompi caído responde 503 y, al volver, el mismo evento sí se aplica', async () => {
      const tenant = await connected();
      const { order, reference, amountCents } = await withLink(tenant);
      h.sim.transactions.set('trx_503', { status: 'APPROVED', reference, amountCents, currency: 'COP' });
      h.sim.down = true;
      const failed = await h.webhook(tenant.tenantId, { transactionId: 'trx_503', status: 'APPROVED', reference, amountCents });
      expect(failed.status).toBe(503);
      expect((await orderDoc(order.id))?.['paymentStatus']).toBe('pending');
      h.sim.down = false;
      expect((await h.webhook(tenant.tenantId, { transactionId: 'trx_503', status: 'APPROVED', reference, amountCents })).body['result']).toBe('applied');
      expect((await orderDoc(order.id))?.['paymentStatus']).toBe('paid');
    });

    it('idempotente: repetir y recibir simultáneos da el mismo resultado', async () => {
      const tenant = await connected();
      const { order, reference, amountCents } = await withLink(tenant);
      h.sim.transactions.set('trx_dup', { status: 'APPROVED', reference, amountCents, currency: 'COP' });
      const event = { transactionId: 'trx_dup', status: 'APPROVED', reference, amountCents };
      const results = await Promise.all(Array.from({ length: 5 }, () => h.webhook(tenant.tenantId, event)));
      expect(results.every((result) => result.status === 200)).toBe(true);
      expect(results.filter((result) => result.body['result'] === 'applied')).toHaveLength(1);
      expect((await h.webhook(tenant.tenantId, event)).status).toBe(200);
      expect((await orderDoc(order.id))?.['paymentStatus']).toBe('paid');
      expect(await contactDoc(order.contactId)).toMatchObject({ totalOrdersCount: 1, totalSpentCop: 199_000 });
      expect(await incidents(tenant.tenantId)).toHaveLength(0);
    });

    it('un rechazo tardío no desaprueba un pago', async () => {
      const tenant = await connected();
      const { order, reference, amountCents } = await withLink(tenant);
      h.sim.transactions.set('trx_a', { status: 'APPROVED', reference, amountCents, currency: 'COP' });
      await h.webhook(tenant.tenantId, { transactionId: 'trx_a', status: 'APPROVED', reference, amountCents });
      await h.webhook(tenant.tenantId, { transactionId: 'trx_b', status: 'DECLINED', reference, amountCents });
      expect((await orderDoc(order.id))?.['paymentStatus']).toBe('paid');
      expect(await attempts(tenant.tenantId, { status: 'approved' })).toHaveLength(1);
    });

    it('un rechazo de un intento pendiente deja el pedido fallido y se puede reintentar con un enlace nuevo', async () => {
      const tenant = await connected();
      const first = await withLink(tenant);
      await h.webhook(tenant.tenantId, { transactionId: 'trx_d', status: 'DECLINED', reference: first.reference, amountCents: first.amountCents });
      expect((await orderDoc(first.order.id))?.['paymentStatus']).toBe('failed');
      const retry = await h.api(tenant, 'owner', 'POST', `/orders/${first.order.id}/payment-link`);
      expect(retry.status).toBe(201);
      expect(retry.body['url']).not.toBe(first.link.body['url']);
    });

    it('PENDING no cambia nada y un evento que no es de un intento se ignora con 200', async () => {
      const tenant = await connected();
      const { order, reference, amountCents } = await withLink(tenant);
      expect((await h.webhook(tenant.tenantId, { transactionId: 'trx_p', status: 'PENDING', reference, amountCents })).body['result']).toBe('ignored');
      expect((await h.webhook(tenant.tenantId, { transactionId: 'trx_x', status: 'APPROVED', reference: 'PED-0-ajeno', amountCents })).status).toBe(200);
      expect((await orderDoc(order.id))?.['paymentStatus']).toBe('pending');
    });

    it('más de 300 eventos por minuto desde una IP dan 429 con Retry-After', async () => {
      const tenant = await connected();
      const event = { transactionId: 't', status: 'APPROVED', reference: 'r', amountCents: 1, eventsSecret: 'mala' };
      const statuses: number[] = [];
      let last = await h.webhook(tenant.tenantId, event, { remoteAddress: '10.20.30.40' });
      statuses.push(last.status);
      for (let i = 1; i < 301; i += 1) {
        last = await h.webhook(tenant.tenantId, event, { remoteAddress: '10.20.30.40' });
        statuses.push(last.status);
      }
      expect(statuses.slice(0, 300).every((status) => status === 401)).toBe(true);
      expect(last.status).toBe(429);
      expect(Number(last.headers['retry-after'])).toBeGreaterThan(0);
      // Otra IP no se ve afectada.
      expect((await h.webhook(tenant.tenantId, event, { remoteAddress: '10.20.30.41' })).status).toBe(401);
    });
  });

  describe('expiración', () => {
    it('el trabajo cierra los intentos vencidos y el pedido pasa a expired; los vigentes no se tocan', async () => {
      const tenant = await connected();
      const old = await withLink(tenant);
      h.clock.advanceMinutes(24 * 60 + 1);
      const fresh = await withLink(tenant);
      const run = await h.runJob('payments-expire-attempts');
      expect(run.status).toBe(200);
      expect(Number(Object(run.body['result'])['expired'])).toBeGreaterThanOrEqual(1);
      expect((await orderDoc(old.order.id))?.['paymentStatus']).toBe('expired');
      expect((await orderDoc(fresh.order.id))?.['paymentStatus']).toBe('pending');
      expect(await attempts(tenant.tenantId, { status: 'expired' })).toHaveLength(1);
      expect((await h.runJob('payments-expire-attempts')).body['result']).toMatchObject({ expired: 0 });
    });

    it('un pago sobre un intento ya vencido deja el pedido paid', async () => {
      const tenant = await connected();
      const { order, reference, amountCents } = await withLink(tenant);
      h.clock.advanceMinutes(24 * 60 + 1);
      await h.runJob('payments-expire-attempts');
      expect((await orderDoc(order.id))?.['paymentStatus']).toBe('expired');
      h.sim.transactions.set('trx_tarde', { status: 'APPROVED', reference, amountCents, currency: 'COP' });
      await h.webhook(tenant.tenantId, { transactionId: 'trx_tarde', status: 'APPROVED', reference, amountCents });
      expect((await orderDoc(order.id))?.['paymentStatus']).toBe('paid');
    });

    it('tras vencer se puede pedir un enlace nuevo', async () => {
      const tenant = await connected();
      const first = await withLink(tenant);
      h.clock.advanceMinutes(24 * 60 + 1);
      await h.runJob('payments-expire-attempts');
      const again = await h.api(tenant, 'owner', 'POST', `/orders/${first.order.id}/payment-link`);
      expect(again.status).toBe(201);
      expect(again.body['url']).not.toBe(first.link.body['url']);
    });
  });
});
