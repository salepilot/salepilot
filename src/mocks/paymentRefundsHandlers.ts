import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { isMoneyAmount } from '@/shared/commerce/money';
import { db } from './db';
import { resolveMockRole } from './authHandlers';

type Order = components['schemas']['Order'];
type OrderRefund = components['schemas']['OrderRefund'];
type PaymentIncident = components['schemas']['PaymentIncident'];

const PAGE_SIZE_DEFAULT = 20;
const REASON_MIN = 3;
const REASON_MAX = 200;
const IDEMPOTENCY_KEY = /^[\w.:-]{8,200}$/;
const MAX_REFUNDS_PER_ORDER = 10;
const REFUNDABLE_KINDS: readonly PaymentIncident['kind'][] = ['paid_on_cancelled', 'duplicate_payment'];
const OPEN_ALERT_STATUSES: readonly PaymentIncident['status'][] = ['open', 'refund_requested'];

/** Para probar los fallos de la pasarela: un motivo con este texto la hace rechazar el reembolso. */
export const MOCK_REFUND_REJECTED_REASON = 'rechazar';
/** Un motivo con este texto simula una pasarela caída (502): no se sabe si llegó. */
export const MOCK_REFUND_DOWN_REASON = 'caer';

const apiError = (status: number, code: string, message: string, details?: Record<string, unknown>) =>
  HttpResponse.json({ code, message, ...(details ? { details } : {}), requestId: `req_${status}_${code}` }, { status });

const notFound = () => apiError(404, 'not_found', 'No encontrado');
const forbidden = () => apiError(403, 'forbidden', 'No tienes permisos suficientes');

/** Owner y admin piden; solo el owner cierra. El panel de escenarios puede cambiar el rol. */
const roleOf = () => resolveMockRole('owner');
const canRefund = () => roleOf() === 'owner' || roleOf() === 'admin';
const canResolve = () => roleOf() === 'owner';

const refundsOf = (orderId: string): OrderRefund[] => db.orderRefunds[orderId] ?? [];
/** Lo reservado por reembolsos en curso y confirmados: el tope que el servidor descuenta de forma atómica. */
const reservedOf = (orderId: string): number =>
  refundsOf(orderId)
    .filter((refund) => refund.status !== 'rejected')
    .reduce((sum, refund) => sum + refund.amountCop, 0);
const refundableOf = (order: Order): number =>
  order.paymentStatus === 'paid' || order.paymentStatus === 'partially_refunded' ? Math.max(0, order.totalCop - reservedOf(order.id)) : 0;

const saveOrder = (updated: Order) => {
  db.orders = db.orders.map((candidate) => (candidate.id === updated.id ? updated : candidate));
};

/** La alerta del detalle del pedido: hay un incidente de dinero sin resolver. Solo en el detalle del panel. */
export const paymentAlertOf = (orderId: string): Order['paymentAlert'] => {
  const found = db.paymentIncidents.find(
    (incident) => incident.orderId === orderId && OPEN_ALERT_STATUSES.includes(incident.status) && REFUNDABLE_KINDS.includes(incident.kind),
  );
  return found && (found.kind === 'paid_on_cancelled' || found.kind === 'duplicate_payment') ? found.kind : null;
};

interface RefundBody {
  amountCop?: unknown;
  reason?: unknown;
}

export const paymentRefundsHandlers = [
  // GET /payments/incidents
  http.get('/api/v1/payments/incidents', ({ request }) => {
    if (!canRefund()) return forbidden();
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const offset = Number(url.searchParams.get('cursor')?.replace('cur_incidents_', '') ?? '0') || 0;
    const limit = Number(url.searchParams.get('limit')) || PAGE_SIZE_DEFAULT;
    const items = db.paymentIncidents
      .filter((incident) => !status || incident.status === status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return HttpResponse.json({
      items: items.slice(offset, offset + limit),
      nextCursor: offset + limit < items.length ? `cur_incidents_${offset + limit}` : null,
    });
  }),

  // POST /payments/incidents/{id}/resolve
  http.post('/api/v1/payments/incidents/:id/resolve', ({ params }) => {
    if (!canRefund()) return forbidden();
    const found = db.paymentIncidents.find((incident) => incident.id === params.id);
    if (!found) return notFound();
    const resolved: PaymentIncident = found.status === 'resolved' ? found : { ...found, status: 'resolved', resolvedAt: new Date().toISOString() };
    db.paymentIncidents = db.paymentIncidents.map((incident) => (incident.id === resolved.id ? resolved : incident));
    return HttpResponse.json(resolved);
  }),

  // POST /payments/incidents/{id}/refund
  http.post('/api/v1/payments/incidents/:id/refund', ({ params }) => {
    if (!canRefund()) return forbidden();
    const found = db.paymentIncidents.find((incident) => incident.id === params.id);
    if (!found) return notFound();
    if (!REFUNDABLE_KINDS.includes(found.kind) || found.status === 'resolved') {
      return apiError(409, 'not_refundable', 'Esto no se puede reembolsar desde SalePilot en su estado actual.');
    }
    const order = db.orders.find((candidate) => candidate.id === found.orderId);
    const requestedAt = new Date().toISOString();
    if (found.status === 'open') {
      db.paymentIncidents = db.paymentIncidents.map((incident) => (incident.id === found.id ? { ...incident, status: 'refund_requested' } : incident));
    }
    return HttpResponse.json(
      { refundId: `rfd_${found.id}`, status: 'requested', amountCop: order?.totalCop ?? 0, refundableCop: 0, requestedAt },
      { status: 202 },
    );
  }),

  // GET /orders/{id}/refunds
  http.get('/api/v1/orders/:id/refunds', ({ params }) => {
    if (!canRefund()) return forbidden();
    const order = db.orders.find((candidate) => candidate.id === params.id);
    if (!order) return notFound();
    return HttpResponse.json({ refundableCop: refundableOf(order), items: [...refundsOf(order.id)].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)) });
  }),

  // POST /orders/{id}/refund
  http.post('/api/v1/orders/:id/refund', async ({ params, request }) => {
    if (!canRefund()) return forbidden();
    const order = db.orders.find((candidate) => candidate.id === params.id);
    if (!order) return notFound();

    const key = request.headers.get('idempotency-key');
    const body = (await request.json().catch(() => ({}))) as RefundBody;
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    const amountCop = body.amountCop;
    const fields: Array<{ field: string; error: string }> = [];
    if (!key || !IDEMPOTENCY_KEY.test(key)) fields.push({ field: 'Idempotency-Key', error: 'Envía una clave de idempotencia de 8 a 200 caracteres.' });
    if (reason.length < REASON_MIN || reason.length > REASON_MAX) fields.push({ field: 'reason', error: 'Escribe el motivo del reembolso (de 3 a 200 caracteres).' });
    if (amountCop !== undefined && (typeof amountCop !== 'number' || !isMoneyAmount(amountCop) || amountCop <= 0)) {
      fields.push({ field: 'amountCop', error: 'Escribe un monto en pesos mayor que cero, con hasta 2 decimales.' });
    }
    if (fields.length > 0 || !key) {
      return apiError(422, 'validation_failed', 'Verifica los campos ingresados en el formulario.', { field: fields[0]?.field ?? '', error: fields[0]?.error ?? '', fields });
    }

    const requestedAmount = typeof amountCop === 'number' ? amountCop : null;
    const known = db.refundKeys.get(key);
    if (known) {
      if (known.orderId !== order.id || known.reason !== reason || known.requestedAmountCop !== requestedAmount) {
        return apiError(409, 'idempotency_key_reused', 'Esa clave de idempotencia ya se usó con otros datos.');
      }
      const existing = refundsOf(order.id).find((refund) => refund.id === known.refundId);
      if (existing) {
        return HttpResponse.json(
          { refundId: existing.id, status: existing.status, amountCop: existing.amountCop, refundableCop: refundableOf(order), requestedAt: existing.requestedAt },
          { status: 202 },
        );
      }
    }

    if (order.paymentMethodKind !== 'hosted_redirect' || (order.paymentStatus !== 'paid' && order.paymentStatus !== 'partially_refunded')) {
      return apiError(409, 'not_refundable', 'Esto no se puede reembolsar desde SalePilot en su estado actual.');
    }
    if (refundsOf(order.id).length >= MAX_REFUNDS_PER_ORDER) {
      return apiError(409, 'refund_limit_reached', 'Este pedido alcanzó el máximo de reembolsos desde SalePilot.');
    }
    const available = refundableOf(order);
    const cents = requestedAmount ?? available;
    if (cents <= 0) return apiError(409, 'not_refundable', 'Esto no se puede reembolsar desde SalePilot en su estado actual.');
    if (cents > available) return apiError(409, 'refund_exceeds_balance', 'El monto supera lo que queda por reembolsar de este pedido.', { refundableCop: available });

    // Escenarios de la pasarela para probar la pantalla.
    if (reason.toLowerCase().includes(MOCK_REFUND_REJECTED_REASON)) {
      return apiError(422, 'refund_rejected', 'La pasarela no aceptó el reembolso de esta transacción.');
    }
    const refund: OrderRefund = {
      id: `rfd_${Date.now().toString(36)}${db.refundKeys.size}`,
      amountCop: cents,
      reason,
      status: 'requested',
      isTotal: cents === available,
      requestedAt: new Date().toISOString(),
      resolvedAt: null,
    };
    // Con la pasarela caída no se sabe si llegó: el reembolso queda en curso, con su monto reservado, y se responde 502.
    db.orderRefunds[order.id] = [refund, ...refundsOf(order.id)];
    db.refundKeys.set(key, { orderId: order.id, reason, requestedAmountCop: requestedAmount, refundId: refund.id });
    if (reason.toLowerCase().includes(MOCK_REFUND_DOWN_REASON)) {
      return apiError(502, 'payment_provider_error', 'La pasarela de pagos no respondió.');
    }
    return HttpResponse.json(
      { refundId: refund.id, status: refund.status, amountCop: refund.amountCop, refundableCop: available - cents, requestedAt: refund.requestedAt },
      { status: 202 },
    );
  }),

  // POST /orders/{id}/refunds/{refundId}/resolution (solo owner)
  http.post('/api/v1/orders/:id/refunds/:refundId/resolution', async ({ params, request }) => {
    if (!canResolve()) return forbidden();
    const order = db.orders.find((candidate) => candidate.id === params.id);
    const refund = order ? refundsOf(order.id).find((candidate) => candidate.id === params.refundId) : undefined;
    if (!order || !refund) return notFound();

    const body = (await request.json().catch(() => ({}))) as { outcome?: unknown };
    if (body.outcome !== 'confirmed' && body.outcome !== 'rejected') {
      return apiError(422, 'validation_failed', 'Verifica los campos ingresados en el formulario.');
    }
    if (refund.status === body.outcome) return HttpResponse.json(refund);
    if (refund.status !== 'requested') return apiError(409, 'not_refundable', 'Esto no se puede reembolsar desde SalePilot en su estado actual.');

    const resolved: OrderRefund = { ...refund, status: body.outcome, resolvedAt: new Date().toISOString() };
    db.orderRefunds[order.id] = refundsOf(order.id).map((candidate) => (candidate.id === resolved.id ? resolved : candidate));
    if (resolved.status === 'confirmed') {
      const refunded = (order.refundedCop ?? 0) + resolved.amountCop;
      saveOrder({ ...order, refundedCop: refunded, paymentStatus: refunded >= order.totalCop ? 'refunded' : 'partially_refunded' });
    }
    return HttpResponse.json(resolved);
  }),
];
