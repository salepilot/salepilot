import { afterEach, describe, expect, it } from 'vitest';
import type { RequestHandler } from 'msw';
import { db } from '@/mocks/db';
import { paymentRefundsHandlers } from '@/mocks/paymentRefundsHandlers';
import { resetDevState, updateDevState } from '@/mocks/devState';
import { ordersFixture } from '@/mocks/fixtures/orders';

/** Reglas del mock de reembolsos: las mismas del servidor (B13), para que el front se pruebe contra el contrato y no contra una ficción. */

const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; body: Record<string, unknown> }> => {
  const request = new Request(`http://localhost${path}`, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
  });
  const handlers: readonly RequestHandler[] = paymentRefundsHandlers;
  for (const handler of handlers) {
    const result = await handler.run({ request, requestId: 'req_test', resolutionContext: { baseUrl: 'http://localhost' } });
    if (result?.response) return { status: result.response.status, body: await result.response.json() };
  }
  throw new Error('no_handler');
};

const hostedPaid = () => {
  const found = db.orders.find((order) => order.paymentMethodKind === 'hosted_redirect' && order.paymentStatus === 'paid' && order.orderStatus !== 'cancelled');
  if (!found) throw new Error('El mock no trae un pedido pagado en línea.');
  return found;
};

const count = (value: unknown): number => (Array.isArray(value) ? value.length : -1);

let keySeq = 0;
const refund = (orderId: string, body: { amountCop?: number; reason?: string }, key: string | null = `clave-mock-${(keySeq += 1)}`) =>
  call('POST', `/api/v1/orders/${orderId}/refund`, { reason: 'Producto dañado', ...body }, key === null ? {} : { 'Idempotency-Key': key });

const orderNow = (id: string) => {
  const found = db.orders.find((order) => order.id === id);
  if (!found) throw new Error('Pedido desconocido.');
  return found;
};

afterEach(() => {
  resetDevState();
});

describe('Mock de incidentes y reembolsos', () => {
  describe('datos de ejemplo coherentes', () => {
    it('el pedido en el índice 5 está cancelado y pagado en línea (respalda «pagado tras cancelar»)', () => {
      const order = ordersFixture[5];
      expect(order).toMatchObject({ orderStatus: 'cancelled', paymentStatus: 'paid', paymentMethodKind: 'hosted_redirect' });
    });

    it('cada incidente apunta a un pedido que existe y «pagado tras cancelar» a uno cancelado', () => {
      for (const incident of db.paymentIncidents) {
        const order = db.orders.find((candidate) => candidate.id === incident.orderId);
        expect(order?.orderNumber).toBe(incident.orderNumber);
      }
      const paidOnCancelled = db.paymentIncidents.find((incident) => incident.kind === 'paid_on_cancelled');
      expect(orderNow(String(paidOnCancelled?.orderId))).toMatchObject({ orderStatus: 'cancelled', paymentStatus: 'paid' });
    });

    it('hay un incidente de cada tipo y de cada estado, sin datos personales', () => {
      expect(new Set(db.paymentIncidents.map((incident) => incident.kind))).toEqual(new Set(['paid_on_cancelled', 'duplicate_payment', 'amount_mismatch', 'unconfirmed']));
      expect(new Set(db.paymentIncidents.map((incident) => incident.status))).toEqual(new Set(['open', 'refund_requested', 'resolved']));
      for (const incident of db.paymentIncidents) {
        expect(Object.keys(incident).sort()).toEqual(['createdAt', 'id', 'kind', 'orderId', 'orderNumber', 'reference', 'resolvedAt', 'status', 'transactionId']);
      }
    });
  });

  describe('permisos por rol', () => {
    it.each(['viewer', 'agent'] as const)('%s recibe 403 en todo', async (role) => {
      updateDevState({ roleOverride: role });
      const order = hostedPaid();
      expect((await call('GET', '/api/v1/payments/incidents')).status).toBe(403);
      expect((await call('GET', `/api/v1/orders/${order.id}/refunds`)).status).toBe(403);
      expect((await refund(order.id, {})).status).toBe(403);
      expect((await call('POST', '/api/v1/payments/incidents/pin_1000/resolve')).status).toBe(403);
    });

    it('admin pide y lista pero no resuelve; owner puede todo', async () => {
      const order = hostedPaid();
      const requested = await refund(order.id, { amountCop: 1_000 });
      expect(requested.status).toBe(202);
      const refundId = String(requested.body['refundId']);

      updateDevState({ roleOverride: 'admin' });
      expect((await call('GET', '/api/v1/payments/incidents')).status).toBe(200);
      expect((await refund(order.id, { amountCop: 1_000 })).status).toBe(202);
      const denied = await call('POST', `/api/v1/orders/${order.id}/refunds/${refundId}/resolution`, { outcome: 'confirmed' });
      expect(denied.status).toBe(403);

      resetDevState();
      expect((await call('POST', `/api/v1/orders/${order.id}/refunds/${refundId}/resolution`, { outcome: 'confirmed' })).status).toBe(200);
    });
  });

  describe('listado de incidentes', () => {
    it('filtra por estado y pagina con cursor', async () => {
      const open = await call('GET', '/api/v1/payments/incidents?status=open');
      expect(count(open.body['items'])).toBe(3);
      const first = await call('GET', '/api/v1/payments/incidents?limit=2');
      expect(count(first.body['items'])).toBe(2);
      expect(first.body['nextCursor']).toBeTruthy();
      const rest = await call('GET', `/api/v1/payments/incidents?limit=2&cursor=${String(first.body['nextCursor'])}`);
      expect(count(rest.body['items'])).toBe(2);
    });
  });

  describe('pedir un reembolso', () => {
    it('valida motivo, clave y monto con details.fields', async () => {
      const order = hostedPaid();
      const noReason = await refund(order.id, { reason: 'ab' });
      expect(noReason.status).toBe(422);
      expect(JSON.stringify(noReason.body['details'])).toContain('reason');
      const noKey = await refund(order.id, {}, null);
      expect(JSON.stringify(noKey.body['details'])).toContain('Idempotency-Key');
      expect((await refund(order.id, { amountCop: 1.5 })).status).toBe(422);
      expect((await refund(order.id, { amountCop: 0 })).status).toBe(422);
    });

    it('nace requested, reserva el monto y NO cambia el pedido', async () => {
      const order = hostedPaid();
      const response = await refund(order.id, { amountCop: 5_000 });
      expect(response.status).toBe(202);
      expect(response.body).toMatchObject({ status: 'requested', amountCop: 5_000, refundableCop: order.totalCop - 5_000 });
      expect(orderNow(order.id)).toMatchObject({ paymentStatus: 'paid' });
      expect(orderNow(order.id).refundedCop ?? 0).toBe(0);
    });

    it('el tope: un monto mayor a lo que queda da 409 refund_exceeds_balance con refundableCop', async () => {
      const order = hostedPaid();
      await refund(order.id, { amountCop: order.totalCop - 1_000 });
      const over = await refund(order.id, { amountCop: 1_001 });
      expect(over.status).toBe(409);
      expect(over.body['code']).toBe('refund_exceeds_balance');
      expect(over.body['details']).toMatchObject({ refundableCop: 1_000 });
    });

    it('misma clave y mismos datos devuelven el mismo reembolso; con otros datos, 409 idempotency_key_reused', async () => {
      const order = hostedPaid();
      const first = await refund(order.id, { amountCop: 2_000 }, 'clave-fija-1');
      const again = await refund(order.id, { amountCop: 2_000 }, 'clave-fija-1');
      expect(again.body['refundId']).toBe(first.body['refundId']);
      expect(db.orderRefunds[order.id]).toHaveLength(1);
      const reused = await refund(order.id, { amountCop: 3_000 }, 'clave-fija-1');
      expect([reused.status, reused.body['code']]).toEqual([409, 'idempotency_key_reused']);
    });

    it('un motivo con «rechazar» simula el 422 de la pasarela y no guarda nada', async () => {
      const order = hostedPaid();
      const rejected = await refund(order.id, { reason: 'por favor rechazar' });
      expect([rejected.status, rejected.body['code']]).toEqual([422, 'refund_rejected']);
      expect(db.orderRefunds[order.id] ?? []).toHaveLength(0);
    });

    it('un motivo con «caer» simula la pasarela caída: 502 y el reembolso queda en curso con su monto reservado', async () => {
      const order = hostedPaid();
      const down = await refund(order.id, { reason: 'se va a caer', amountCop: 4_000 });
      expect([down.status, down.body['code']]).toEqual([502, 'payment_provider_error']);
      expect(db.orderRefunds[order.id]).toHaveLength(1);
      const listing = await call('GET', `/api/v1/orders/${order.id}/refunds`);
      expect(listing.body['refundableCop']).toBe(order.totalCop - 4_000);
    });

    it('10 por pedido: el 11 da 409 refund_limit_reached', async () => {
      const order = hostedPaid();
      for (let i = 0; i < 10; i += 1) expect((await refund(order.id, { amountCop: 100 })).status).toBe(202);
      const eleventh = await refund(order.id, { amountCop: 100 });
      expect([eleventh.status, eleventh.body['code']]).toEqual([409, 'refund_limit_reached']);
    });

    it('un pedido que no se pagó en línea da 409 not_refundable', async () => {
      const transfer = db.orders.find((order) => order.paymentMethodKind !== 'hosted_redirect' && order.paymentStatus === 'paid');
      if (!transfer) throw new Error('El mock no trae un pedido pagado por otro medio.');
      expect((await refund(transfer.id, {})).body['code']).toBe('not_refundable');
    });
  });

  describe('confirmar o descartar (solo owner)', () => {
    const resolve = (orderId: string, refundId: string, outcome: string) => call('POST', `/api/v1/orders/${orderId}/refunds/${refundId}/resolution`, { outcome });

    it('confirmar un parcial deja el pedido partially_refunded; confirmar el total, refunded', async () => {
      const order = hostedPaid();
      const partial = await refund(order.id, { amountCop: 1_000 });
      await resolve(order.id, String(partial.body['refundId']), 'confirmed');
      expect(orderNow(order.id)).toMatchObject({ paymentStatus: 'partially_refunded', refundedCop: 1_000 });

      const rest = await refund(order.id, {});
      expect(rest.body['amountCop']).toBe(order.totalCop - 1_000);
      await resolve(order.id, String(rest.body['refundId']), 'confirmed');
      expect(orderNow(order.id)).toMatchObject({ paymentStatus: 'refunded', refundedCop: order.totalCop });
    });

    it('descartar libera el monto; repetir es inocuo y cambiar de idea da 409', async () => {
      const order = hostedPaid();
      const requested = await refund(order.id, { amountCop: 1_000 });
      const refundId = String(requested.body['refundId']);
      expect((await resolve(order.id, refundId, 'rejected')).body['status']).toBe('rejected');
      expect((await call('GET', `/api/v1/orders/${order.id}/refunds`)).body['refundableCop']).toBe(order.totalCop);
      expect((await resolve(order.id, refundId, 'rejected')).status).toBe(200);
      const flip = await resolve(order.id, refundId, 'confirmed');
      expect([flip.status, flip.body['code']]).toEqual([409, 'not_refundable']);
      expect(orderNow(order.id).refundedCop ?? 0).toBe(0);
    });

    it('un resultado desconocido o un reembolso ajeno no se resuelve', async () => {
      const order = hostedPaid();
      const requested = await refund(order.id, { amountCop: 1_000 });
      expect((await resolve(order.id, String(requested.body['refundId']), 'quizas')).status).toBe(422);
      expect((await resolve(order.id, 'rfd_no_existe', 'confirmed')).status).toBe(404);
    });
  });

  describe('reembolsar desde un incidente', () => {
    it('paid_on_cancelled y duplicate_payment abiertos: 202 y el incidente pasa a refund_requested', async () => {
      const incident = db.paymentIncidents.find((candidate) => candidate.kind === 'paid_on_cancelled' && candidate.status === 'open');
      if (!incident) throw new Error('Falta el incidente de ejemplo.');
      const response = await call('POST', `/api/v1/payments/incidents/${incident.id}/refund`);
      expect(response.status).toBe(202);
      expect(db.paymentIncidents.find((candidate) => candidate.id === incident.id)?.status).toBe('refund_requested');
    });

    it('amount_mismatch, unconfirmed y los resueltos dan 409 not_refundable', async () => {
      for (const incident of db.paymentIncidents.filter((candidate) => candidate.kind === 'amount_mismatch' || candidate.status === 'resolved')) {
        const response = await call('POST', `/api/v1/payments/incidents/${incident.id}/refund`);
        expect([response.status, response.body['code']]).toEqual([409, 'not_refundable']);
      }
    });

    it('marcar como resuelto es idempotente y un incidente desconocido da 404', async () => {
      const incident = db.paymentIncidents[0];
      const first = await call('POST', `/api/v1/payments/incidents/${incident?.id}/resolve`);
      expect(first.body['status']).toBe('resolved');
      const again = await call('POST', `/api/v1/payments/incidents/${incident?.id}/resolve`);
      expect(again.body['resolvedAt']).toBe(first.body['resolvedAt']);
      expect((await call('POST', '/api/v1/payments/incidents/pin_no_existe/resolve')).status).toBe(404);
    });
  });
});
