import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { connectWompi, payOrderOnline, startHarness, WOMPI_KEYS, type Harness, type TestTenant } from '../../../testing/harness.js';

describe('reembolsos total y parcial (API completa, Wompi simulado)', { timeout: 180_000 }, () => {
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

  let keySeq = 0;
  const key = (): string => `clave-prueba-${(keySeq += 1)}`;

  const setup = async () => {
    const tenant = await h.newTenant();
    expect((await connectWompi(h, tenant)).status).toBe(200);
    const paid = await payOrderOnline(h, tenant);
    return { tenant, ...paid };
  };

  const refund = (tenant: TestTenant, orderId: string, body: { amountCop?: number; reason?: string }, idempotencyKey: string | null = key(), role: 'owner' | 'admin' | 'agent' | 'viewer' = 'owner') =>
    h.api(tenant, role, 'POST', `/orders/${orderId}/refund`, { reason: 'Producto dañado', ...body }, idempotencyKey === null ? {} : { 'idempotency-key': idempotencyKey });

  const orderDoc = (id: string) => h.docById('orders', id);
  const contactDoc = (id: string) => h.docById('contacts', id);
  const attemptOf = (tenantId: string, transactionId: string) => h.mongo.db.collection('payment_attempts').findOne({ tenantId, transactionId });
  const ledger = (tenantId: string) => h.mongo.db.collection('payment_refunds').find({ tenantId }).toArray();
  const incidents = (tenantId: string) => h.mongo.db.collection('payment_incidents').find({ tenantId }).toArray();
  const voidCalls = () => h.sim.callsTo('/void');

  describe('pedir', () => {
    it('total: 202, queda requested, no cambia el pedido y la pasarela recibe centavos con la llave privada', async () => {
      const { tenant, order, transactionId } = await setup();
      const response = await refund(tenant, order.id, {});
      expect(response.status).toBe(202);
      expect(response.body).toMatchObject({ status: 'requested', amountCop: 199_000, refundableCop: 0 });

      expect(voidCalls()).toHaveLength(1);
      const call = voidCalls()[0];
      expect(call?.path).toBe(`/v1/transactions/${transactionId}/void`);
      expect(call?.authorization).toBe(`Bearer ${WOMPI_KEYS.privateKey}`);
      expect(JSON.parse(call?.body ?? '{}')).toEqual({ amount_in_cents: 19_900_000 });

      expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'paid', refundedCop: 0 });
      expect(await ledger(tenant.tenantId)).toHaveLength(1);
    });

    it('parcial: reserva el monto, informa lo que queda y no cambia el pedido', async () => {
      const { tenant, order } = await setup();
      const response = await refund(tenant, order.id, { amountCop: 50_000 });
      expect(response.status).toBe(202);
      expect(response.body).toMatchObject({ status: 'requested', amountCop: 50_000, refundableCop: 149_000 });
      expect(JSON.parse(voidCalls()[0]?.body ?? '{}')).toEqual({ amount_in_cents: 5_000_000 });
      expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'paid', refundedCop: 0 });
      const listing = await h.api(tenant, 'owner', 'GET', `/orders/${order.id}/refunds`);
      expect(listing.body).toMatchObject({ refundableCop: 149_000, items: [{ amountCop: 50_000, status: 'requested', isTotal: false }] });
    });

    it('exige motivo, clave de idempotencia y un monto entero válido (422 con campos)', async () => {
      const { tenant, order } = await setup();
      const noReason = await refund(tenant, order.id, { reason: 'ab' });
      expect(noReason.status).toBe(422);
      expect(JSON.stringify(noReason.body['details'])).toContain('reason');
      const noKey = await refund(tenant, order.id, {}, null);
      expect(noKey.status).toBe(422);
      expect(JSON.stringify(noKey.body['details'])).toContain('Idempotency-Key');
      for (const amountCop of [0, -5, 1500.5, 10_000_000_001]) {
        const bad = await refund(tenant, order.id, { amountCop });
        expect(bad.status).toBe(422);
      }
      expect(voidCalls()).toHaveLength(0);
      expect(await ledger(tenant.tenantId)).toHaveLength(0);
    });

    it('un monto sobre lo que queda da 409 refund_exceeds_balance con lo que se puede devolver', async () => {
      const { tenant, order } = await setup();
      const response = await refund(tenant, order.id, { amountCop: 199_001 });
      expect(response.status).toBe(409);
      expect(response.body['code']).toBe('refund_exceeds_balance');
      expect(response.body['details']).toMatchObject({ refundableCop: 199_000 });
      expect(voidCalls()).toHaveLength(0);
    });

    it('dos peticiones a la vez que no caben juntas: una aceptada y una 409 refund_exceeds_balance', async () => {
      const { tenant, order, transactionId } = await setup();
      const [a, b] = await Promise.all([refund(tenant, order.id, { amountCop: 120_000 }), refund(tenant, order.id, { amountCop: 120_000 })]);
      expect([a.status, b.status].sort()).toEqual([202, 409]);
      expect([a, b].find((response) => response.status === 409)?.body['code']).toBe('refund_exceeds_balance');
      expect(voidCalls()).toHaveLength(1);
      expect((await attemptOf(tenant.tenantId, transactionId))?.['refundReservedCents']).toBe(12_000_000);
    });

    it('nunca se devuelve más de lo cobrado aunque lleguen muchas a la vez', async () => {
      const { tenant, order, transactionId } = await setup();
      const responses = await Promise.all(Array.from({ length: 8 }, () => refund(tenant, order.id, { amountCop: 30_000 })));
      const accepted = responses.filter((response) => response.status === 202).length;
      expect(accepted).toBe(6);
      expect(voidCalls()).toHaveLength(6);
      expect(Number((await attemptOf(tenant.tenantId, transactionId))?.['refundReservedCents'])).toBeLessThanOrEqual(19_900_000);
    });

    it('un pedido que no se pagó en línea o ya está reembolsado da 409 not_refundable', async () => {
      const { tenant } = await setup();
      const pending = await h.seedOrder(tenant.tenantId);
      const unpaid = await refund(tenant, pending.id, {});
      expect([unpaid.status, unpaid.body['code']]).toEqual([409, 'not_refundable']);
      const transfer = await h.seedOrder(tenant.tenantId, { paymentStatus: 'paid' });
      expect((await refund(tenant, transfer.id, {})).body['code']).toBe('not_refundable');
      expect(voidCalls()).toHaveLength(0);
    });
  });

  describe('idempotencia', () => {
    it('misma clave y mismos datos devuelven el mismo reembolso sin volver a llamar a la pasarela', async () => {
      const { tenant, order } = await setup();
      const idempotencyKey = key();
      const first = await refund(tenant, order.id, { amountCop: 40_000 }, idempotencyKey);
      const second = await refund(tenant, order.id, { amountCop: 40_000 }, idempotencyKey);
      expect(second.status).toBe(202);
      expect(second.body['refundId']).toBe(first.body['refundId']);
      expect(second.body['requestedAt']).toBe(first.body['requestedAt']);
      expect(voidCalls()).toHaveLength(1);
      expect(await ledger(tenant.tenantId)).toHaveLength(1);
    });

    it('simultáneas con la misma clave dejan un solo reembolso y una sola llamada', async () => {
      const { tenant, order } = await setup();
      const idempotencyKey = key();
      const responses = await Promise.all(Array.from({ length: 4 }, () => refund(tenant, order.id, { amountCop: 40_000 }, idempotencyKey)));
      expect(new Set(responses.map((response) => response.body['refundId'])).size).toBe(1);
      expect(voidCalls()).toHaveLength(1);
      expect(await ledger(tenant.tenantId)).toHaveLength(1);
    });

    it('la misma clave con otros datos da 409 idempotency_key_reused', async () => {
      const { tenant, order } = await setup();
      const idempotencyKey = key();
      await refund(tenant, order.id, { amountCop: 40_000 }, idempotencyKey);
      const otherAmount = await refund(tenant, order.id, { amountCop: 41_000 }, idempotencyKey);
      expect([otherAmount.status, otherAmount.body['code']]).toEqual([409, 'idempotency_key_reused']);
      const otherReason = await refund(tenant, order.id, { amountCop: 40_000, reason: 'Otro motivo distinto' }, idempotencyKey);
      expect(otherReason.body['code']).toBe('idempotency_key_reused');
      expect(voidCalls()).toHaveLength(1);
    });
  });

  describe('fallos de la pasarela', () => {
    it('un rechazo (422) libera la reserva y queda rejected; con otra clave se puede volver a pedir', async () => {
      const { tenant, order, transactionId } = await setup();
      h.sim.voidMode = 'reject';
      const rejected = await refund(tenant, order.id, { amountCop: 60_000 });
      expect([rejected.status, rejected.body['code']]).toEqual([422, 'refund_rejected']);
      expect((await attemptOf(tenant.tenantId, transactionId))?.['refundReservedCents']).toBe(0);
      expect((await ledger(tenant.tenantId)).map((entry) => entry['status'])).toEqual(['rejected']);

      h.sim.voidMode = 'accept';
      const retry = await refund(tenant, order.id, { amountCop: 60_000 });
      expect(retry.status).toBe(202);
      expect((await attemptOf(tenant.tenantId, transactionId))?.['refundReservedCents']).toBe(6_000_000);
    });

    it('una caída (502) conserva la reserva, no reintenta y deja el reembolso requested', async () => {
      const { tenant, order, transactionId } = await setup();
      h.sim.voidMode = 'fail';
      const failed = await refund(tenant, order.id, { amountCop: 60_000 });
      expect([failed.status, failed.body['code']]).toEqual([502, 'payment_provider_error']);
      expect(voidCalls()).toHaveLength(1);
      expect((await attemptOf(tenant.tenantId, transactionId))?.['refundReservedCents']).toBe(6_000_000);
      expect((await ledger(tenant.tenantId)).map((entry) => entry['status'])).toEqual(['requested']);

      // La reserva sigue ocupando el tope: no se puede pedir lo que podría estar ya devuelto.
      h.sim.voidMode = 'accept';
      const tooMuch = await refund(tenant, order.id, { amountCop: 150_000 });
      expect(tooMuch.body['code']).toBe('refund_exceeds_balance');
    });

    it('repetir con la misma clave tras un 502 no vuelve a llamar a la pasarela', async () => {
      const { tenant, order } = await setup();
      h.sim.voidMode = 'fail';
      const idempotencyKey = key();
      await refund(tenant, order.id, { amountCop: 60_000 }, idempotencyKey);
      h.sim.voidMode = 'accept';
      const again = await refund(tenant, order.id, { amountCop: 60_000 }, idempotencyKey);
      expect(again.status).toBe(202);
      expect(voidCalls()).toHaveLength(1);
    });

    it('sin pasarela conectada no se reserva nada (422 payment_not_configured)', async () => {
      const { tenant, order, transactionId } = await setup();
      await h.api(tenant, 'owner', 'DELETE', '/store-settings/payments/wompi');
      const response = await refund(tenant, order.id, { amountCop: 60_000 });
      expect([response.status, response.body['code']]).toEqual([422, 'payment_not_configured']);
      expect((await attemptOf(tenant.tenantId, transactionId))?.['refundReservedCents']).toBe(0);
    });
  });

  describe('resolver (solo owner)', () => {
    const resolution = (tenant: TestTenant, orderId: string, refundId: string, outcome: 'confirmed' | 'rejected', role: 'owner' | 'admin' = 'owner') =>
      h.api(tenant, role, 'POST', `/orders/${orderId}/refunds/${refundId}/resolution`, { outcome });

    it('confirmar un parcial pasa el pedido a partially_refunded y los totales del contacto aportan total menos devuelto', async () => {
      const { tenant, order } = await setup();
      expect(await contactDoc(order.contactId)).toMatchObject({ totalOrdersCount: 1, totalSpentCop: 199_000 });
      const requested = await refund(tenant, order.id, { amountCop: 50_000 });
      const refundId = String(requested.body['refundId']);

      const denied = await resolution(tenant, order.id, refundId, 'confirmed', 'admin');
      expect(denied.status).toBe(403);
      expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'paid', refundedCop: 0 });

      const confirmed = await resolution(tenant, order.id, refundId, 'confirmed');
      expect(confirmed.status).toBe(200);
      expect(confirmed.body).toMatchObject({ id: refundId, status: 'confirmed' });
      expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'partially_refunded', refundedCop: 50_000 });
      expect(await contactDoc(order.contactId)).toMatchObject({ totalOrdersCount: 1, totalSpentCop: 149_000 });

      const detail = await h.api(tenant, 'owner', 'GET', `/orders/${order.id}`);
      expect(detail.body).toMatchObject({ paymentStatus: 'partially_refunded', refundedCop: 50_000 });
    });

    it('confirmar todo lo cobrado deja el pedido refunded y fuera de los totales', async () => {
      const { tenant, order } = await setup();
      const requested = await refund(tenant, order.id, { amountCop: 199_000 });
      await resolution(tenant, order.id, String(requested.body['refundId']), 'confirmed');
      expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'refunded', refundedCop: 199_000 });
      expect(await contactDoc(order.contactId)).toMatchObject({ totalOrdersCount: 0, totalSpentCop: 0 });
    });

    it('descartar libera el monto reservado; repetir el mismo resultado es inocuo; cambiar de idea da 409', async () => {
      const { tenant, order, transactionId } = await setup();
      const requested = await refund(tenant, order.id, { amountCop: 50_000 });
      const refundId = String(requested.body['refundId']);
      expect((await resolution(tenant, order.id, refundId, 'rejected')).body['status']).toBe('rejected');
      expect((await attemptOf(tenant.tenantId, transactionId))?.['refundReservedCents']).toBe(0);
      expect((await resolution(tenant, order.id, refundId, 'rejected')).status).toBe(200);
      const flip = await resolution(tenant, order.id, refundId, 'confirmed');
      expect([flip.status, flip.body['code']]).toEqual([409, 'not_refundable']);
      expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'paid', refundedCop: 0 });
      // Lo liberado vuelve a poder devolverse.
      expect((await refund(tenant, order.id, { amountCop: 199_000 })).status).toBe(202);
    });

    it('un reembolso de otro pedido o de otro negocio no se resuelve (404)', async () => {
      const { tenant, order } = await setup();
      const other = await setup();
      const requested = await refund(tenant, order.id, { amountCop: 50_000 });
      const refundId = String(requested.body['refundId']);
      expect((await resolution(tenant, other.order.id, refundId, 'confirmed')).status).toBe(404);
      expect((await resolution(other.tenant, order.id, refundId, 'confirmed')).status).toBe(404);
    });
  });

  describe('anulación total confirmada por la pasarela (webhook VOIDED)', () => {
    it('sin reembolso parcial: el pedido pasa a refunded y se confirman los reembolsos en curso', async () => {
      const { tenant, order, transactionId, reference, amountCents } = await setup();
      const requested = await refund(tenant, order.id, {});
      h.sim.transactions.set(transactionId, { status: 'VOIDED', reference, amountCents, currency: 'COP' });
      const response = await h.webhook(tenant.tenantId, { transactionId, status: 'VOIDED', reference, amountCents });
      expect(response.body['result']).toBe('applied');
      expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'refunded', refundedCop: 199_000 });
      expect((await ledger(tenant.tenantId)).find((entry) => entry['_id'] === requested.body['refundId'])?.['status']).toBe('confirmed');
      expect(await contactDoc(order.contactId)).toMatchObject({ totalOrdersCount: 0, totalSpentCop: 0 });
    });

    it('S1: con un parcial en curso, VOIDED queda como incidente unconfirmed y no mueve nada', async () => {
      const { tenant, order, transactionId, reference, amountCents } = await setup();
      const requested = await refund(tenant, order.id, { amountCop: 50_000 });
      h.sim.transactions.set(transactionId, { status: 'VOIDED', reference, amountCents, currency: 'COP' });
      const response = await h.webhook(tenant.tenantId, { transactionId, status: 'VOIDED', reference, amountCents });
      expect(response.status).toBe(200);
      expect(response.body['result']).toBe('ignored');
      expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'paid', refundedCop: 0 });
      expect((await attemptOf(tenant.tenantId, transactionId))?.['status']).toBe('approved');
      expect((await attemptOf(tenant.tenantId, transactionId))?.['refundReservedCents']).toBe(5_000_000);
      expect((await ledger(tenant.tenantId)).find((entry) => entry['_id'] === requested.body['refundId'])?.['status']).toBe('requested');
      expect((await incidents(tenant.tenantId)).map((incident) => incident['kind'])).toEqual(['unconfirmed']);
      expect(await contactDoc(order.contactId)).toMatchObject({ totalOrdersCount: 1, totalSpentCop: 199_000 });
    });

    it('S1: con un parcial ya confirmado, VOIDED tampoco marca todo como devuelto', async () => {
      const { tenant, order, transactionId, reference, amountCents } = await setup();
      const requested = await refund(tenant, order.id, { amountCop: 50_000 });
      await h.api(tenant, 'owner', 'POST', `/orders/${order.id}/refunds/${String(requested.body['refundId'])}/resolution`, { outcome: 'confirmed' });
      h.sim.transactions.set(transactionId, { status: 'VOIDED', reference, amountCents, currency: 'COP' });
      const response = await h.webhook(tenant.tenantId, { transactionId, status: 'VOIDED', reference, amountCents });
      expect(response.body['result']).toBe('ignored');
      expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'partially_refunded', refundedCop: 50_000 });
      expect((await attemptOf(tenant.tenantId, transactionId))?.['refundReservedCents']).toBe(5_000_000);
      expect((await incidents(tenant.tenantId)).map((incident) => incident['kind'])).toEqual(['unconfirmed']);
    });

    it('S1: un parcial descartado ya no frena una anulación total', async () => {
      const { tenant, order, transactionId, reference, amountCents } = await setup();
      const requested = await refund(tenant, order.id, { amountCop: 50_000 });
      await h.api(tenant, 'owner', 'POST', `/orders/${order.id}/refunds/${String(requested.body['refundId'])}/resolution`, { outcome: 'rejected' });
      h.sim.transactions.set(transactionId, { status: 'VOIDED', reference, amountCents, currency: 'COP' });
      expect((await h.webhook(tenant.tenantId, { transactionId, status: 'VOIDED', reference, amountCents })).body['result']).toBe('applied');
      expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'refunded' });
    });
  });

  describe('frenos', () => {
    it('10 reembolsos por pedido (los rechazados cuentan) y el 11 da 409 refund_limit_reached', async () => {
      const { tenant, order } = await setup();
      for (let i = 0; i < 10; i += 1) {
        expect((await refund(tenant, order.id, { amountCop: 1_000 })).status).toBe(202);
      }
      const eleventh = await refund(tenant, order.id, { amountCop: 1_000 });
      expect([eleventh.status, eleventh.body['code']]).toEqual([409, 'refund_limit_reached']);
      expect(voidCalls()).toHaveLength(10);
    });

    it('30 por hora y negocio: el 31 da 429 con Retry-After', async () => {
      const tenant = await h.newTenant();
      await connectWompi(h, tenant);
      const orders = [];
      for (let i = 0; i < 4; i += 1) orders.push(await payOrderOnline(h, tenant));
      let sent = 0;
      for (let i = 0; i < 30; i += 1) {
        const target = orders[Math.floor(i / 8)];
        if (!target) throw new Error('Faltan pedidos de prueba.');
        expect((await refund(tenant, target.order.id, { amountCop: 1_000 })).status).toBe(202);
        sent += 1;
      }
      expect(sent).toBe(30);
      const blocked = await refund(tenant, orders[3]?.order.id ?? '', { amountCop: 1_000 });
      expect(blocked.status).toBe(429);
      expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
      expect(voidCalls()).toHaveLength(30);
    });
  });

  describe('permisos por rol', () => {
    it('viewer y agent no ven ni piden reembolsos; admin pide y lista pero no resuelve; owner todo', async () => {
      const { tenant, order } = await setup();
      for (const role of ['viewer', 'agent'] as const) {
        expect((await refund(tenant, order.id, {}, key(), role)).status).toBe(403);
        expect((await h.api(tenant, role, 'GET', `/orders/${order.id}/refunds`)).status).toBe(403);
        expect((await h.api(tenant, role, 'GET', '/payments/incidents')).status).toBe(403);
      }
      expect(voidCalls()).toHaveLength(0);

      const requested = await refund(tenant, order.id, { amountCop: 10_000 }, key(), 'admin');
      expect(requested.status).toBe(202);
      expect((await h.api(tenant, 'admin', 'GET', `/orders/${order.id}/refunds`)).status).toBe(200);
      expect((await h.api(tenant, 'admin', 'GET', '/payments/incidents')).status).toBe(200);
      const refundId = String(requested.body['refundId']);
      expect((await h.api(tenant, 'admin', 'POST', `/orders/${order.id}/refunds/${refundId}/resolution`, { outcome: 'confirmed' })).status).toBe(403);
      expect((await h.api(tenant, 'owner', 'POST', `/orders/${order.id}/refunds/${refundId}/resolution`, { outcome: 'confirmed' })).status).toBe(200);
    });

    it('el reembolso queda a nombre de quien lo pidió', async () => {
      const { tenant, order } = await setup();
      await refund(tenant, order.id, { amountCop: 10_000 }, key(), 'admin');
      const [entry] = await ledger(tenant.tenantId);
      expect(entry?.['requestedBy']).toBe(tenant.userIds.admin);
    });
  });
});
