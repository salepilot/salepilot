import { AppError, notFound, notRefundable } from '../../../shared/errors.js';
import { REFUNDABLE_INCIDENTS, type IncidentStatus, type PaymentIncident } from '../domain/types.js';
import type { PaymentDeps } from './deps.js';
import { submitRefund, type RefundActor, type RefundRequested } from './refunds.js';

const toIncidentView = async (deps: PaymentDeps, incident: PaymentIncident) => {
  let orderNumber: string | null = null;
  if (incident.orderId !== null) {
    try {
      orderNumber = (await deps.orders.find(incident.tenantId, incident.orderId)).orderNumber;
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
    }
  }
  return {
    id: incident.id,
    orderId: incident.orderId,
    orderNumber,
    kind: incident.kind,
    status: incident.status,
    reference: incident.reference,
    transactionId: incident.transactionId,
    createdAt: incident.createdAt.toISOString(),
    resolvedAt: incident.resolvedAt ? incident.resolvedAt.toISOString() : null,
  };
};

const PAGE_SIZE = { default: 20, max: 100 } as const;

export const listPaymentIncidents = async (
  deps: PaymentDeps,
  tenantId: string,
  query: { status?: IncidentStatus | undefined; cursor?: string | undefined; limit?: number | undefined },
) => {
  const limit = Math.min(Math.max(query.limit ?? PAGE_SIZE.default, 1), PAGE_SIZE.max);
  const page = await deps.incidents.list(tenantId, { limit, ...(query.status ? { status: query.status } : {}), ...(query.cursor ? { cursor: query.cursor } : {}) });
  return { items: await Promise.all(page.items.map((incident) => toIncidentView(deps, incident))), nextCursor: page.next };
};

/**
 * `POST /payments/incidents/{id}/refund`: anula en la pasarela la transacción del incidente (todo lo que queda de ella). Entra en el
 * mismo libro y con el mismo tope que los reembolsos del pedido. Idempotente por incidente. Si la transacción no es la que pagó el
 * pedido (un cobro duplicado) el reembolso no se asocia al pedido: no cambia sus montos.
 */
export const requestIncidentRefund = async (deps: PaymentDeps, actor: RefundActor, incidentId: string): Promise<RefundRequested> => {
  const { tenantId } = actor;
  await deps.gate.requireWritable(tenantId);
  const incident = await deps.incidents.find(tenantId, incidentId);
  if (!incident) throw notFound();
  if (!REFUNDABLE_INCIDENTS.includes(incident.kind) || incident.status === 'resolved') throw notRefundable();
  const attempt = await deps.attempts.findByReference(tenantId, incident.reference);
  if (!attempt || attempt.transactionId !== incident.transactionId) throw notRefundable();

  await deps.refundLimiter.hit(tenantId);
  const orderOwnsIt = incident.orderId !== null && (await deps.orders.referenceOf(tenantId, incident.orderId)) === incident.reference;
  const result = await submitRefund(deps, {
    tenantId,
    userId: actor.userId,
    orderId: orderOwnsIt ? incident.orderId : null,
    attempt,
    amountCents: null,
    requestedAmountCop: null,
    reason: `Incidente de pago: ${incident.kind}`,
    key: `incident:${incident.id}`,
    sameRequest: () => true,
  });
  await deps.incidents.setStatus(tenantId, incidentId, ['open'], 'refund_requested', deps.clock.now());
  return result;
};

/** `POST /payments/incidents/{id}/resolve`: la persona ya lo resolvió (por ejemplo, reembolsó desde el panel de la pasarela). */
export const resolvePaymentIncident = async (deps: PaymentDeps, tenantId: string, incidentId: string) => {
  await deps.gate.requireWritable(tenantId);
  if (!(await deps.incidents.find(tenantId, incidentId))) throw notFound();
  await deps.incidents.setStatus(tenantId, incidentId, ['open', 'refund_requested'], 'resolved', deps.clock.now());
  const current = await deps.incidents.find(tenantId, incidentId);
  if (!current) throw notFound();
  return toIncidentView(deps, current);
};

/** Incidente de dinero sin resolver del pedido: el detalle del panel lo muestra para que alguien reembolse. */
export const unresolvedPaymentAlert = (deps: PaymentDeps, tenantId: string, orderId: string): Promise<'paid_on_cancelled' | 'duplicate_payment' | null> =>
  deps.incidents.unresolvedAlert(tenantId, orderId);
