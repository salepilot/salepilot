import { idempotencyKeyReused, notFound, notRefundable, paymentNotConfigured, paymentProviderError, refundExceedsBalance, refundLimitReached, refundRejected, validationFailed, type FieldError } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { copToCents } from '../../../shared/money.js';
import { UpstreamError } from '../../../shared/http/httpClient.js';
import { PAYMENT_POLICY, cleanRefundReason, isValidIdempotencyKey } from '../domain/rules.js';
import type { PaymentAttempt, PaymentRefund, ProviderRecord, RefundStatus } from '../domain/types.js';
import { unseal, type PaymentDeps } from './deps.js';

export interface RefundRequested {
  refundId: string;
  status: RefundStatus;
  amountCop: number;
  /** Lo que queda por devolver después de reservar este reembolso. */
  refundableCop: number;
  requestedAt: string;
}

const refundableCentsOf = (attempt: PaymentAttempt): number => Math.max(0, attempt.amountCents - attempt.refundReservedCents);

const toRequested = (refund: PaymentRefund, refundableCents: number): RefundRequested => ({
  refundId: refund.id,
  status: refund.status,
  amountCop: refund.amountCents / 100,
  refundableCop: Math.floor(refundableCents / 100),
  requestedAt: refund.requestedAt.toISOString(),
});

const toRefundView = (refund: PaymentRefund) => ({
  id: refund.id,
  amountCop: refund.amountCents / 100,
  reason: refund.reason,
  status: refund.status,
  isTotal: refund.isTotal,
  requestedAt: refund.requestedAt.toISOString(),
  resolvedAt: refund.resolvedAt ? refund.resolvedAt.toISOString() : null,
});

/**
 * Llave privada del negocio para anular. Se lee **antes** de reservar o guardar nada: sin pasarela o sin llave legible no queda
 * ningún efecto a medias.
 */
const refundCredentials = async (deps: PaymentDeps, tenantId: string): Promise<{ mode: ProviderRecord['mode']; privateKey: string }> => {
  const record = await deps.providers.find(tenantId, 'wompi');
  if (!record) throw paymentNotConfigured();
  const privateKey = unseal(deps, tenantId, 'privateKey', record.sealed.privateKey);
  if (privateKey === null) throw paymentNotConfigured();
  return { mode: record.mode, privateKey };
};

export interface RefundSubmission {
  tenantId: string;
  userId: string;
  orderId: string | null;
  attempt: PaymentAttempt;
  /** Centavos por devolver; `null` = todo lo que queda. */
  amountCents: number | null;
  requestedAmountCop: number | null;
  reason: string;
  key: string;
  /** Devuelve `true` si un reembolso ya guardado con esa clave es el mismo que se pide ahora. */
  sameRequest: (existing: PaymentRefund) => boolean;
}

/**
 * Registra y envía un reembolso. Orden pensado para no devolver nunca de más ni dos veces:
 * 1. credenciales (sin efectos); 2. la clave de idempotencia (repetir devuelve el mismo, otra petición con la misma clave y otros datos
 * es 409); 3. el reembolso se guarda `requested` (la clave es única: una carrera deja uno solo); 4. el monto se **reserva** de forma
 * atómica en el intento (el tope); 5. recién entonces se llama a la pasarela. Si la pasarela lo rechaza se libera y se marca
 * `rejected`. Si no responde (red o 5xx) no se sabe si llegó: **se conserva la reserva** y no se reintenta solo, para no devolver
 * dos veces; el owner lo resuelve tras revisar la pasarela.
 */
export const submitRefund = async (deps: PaymentDeps, input: RefundSubmission): Promise<RefundRequested> => {
  const { tenantId, attempt } = input;
  if (attempt.status !== 'approved' || attempt.transactionId === null) throw notRefundable();
  const gateway = await refundCredentials(deps, tenantId);

  const replay = async (existing: PaymentRefund): Promise<RefundRequested> => {
    if (!input.sameRequest(existing)) throw idempotencyKeyReused();
    const current = await deps.attempts.findById(tenantId, existing.attemptId);
    return toRequested(existing, current ? refundableCentsOf(current) : 0);
  };
  const already = await deps.refunds.findByKey(tenantId, input.key);
  if (already) return replay(already);

  if (input.orderId !== null && (await deps.refunds.countByOrder(tenantId, input.orderId)) >= PAYMENT_POLICY.maxRefundsPerOrder) {
    throw refundLimitReached();
  }
  const available = refundableCentsOf(attempt);
  const cents = input.amountCents ?? available;
  if (cents <= 0) throw notRefundable();
  if (cents > available) throw refundExceedsBalance(Math.floor(available / 100));

  const refund: PaymentRefund = {
    id: newId('rfd'),
    tenantId,
    orderId: input.orderId,
    attemptId: attempt.id,
    transactionId: attempt.transactionId,
    amountCents: cents,
    requestedAmountCop: input.requestedAmountCop,
    isTotal: cents === available,
    reason: input.reason,
    status: 'requested',
    idempotencyKey: input.key,
    requestedBy: input.userId,
    requestedAt: deps.clock.now(),
    resolvedAt: null,
    resolvedBy: null,
  };
  if ((await deps.refunds.insert(refund)) === 'exists') {
    const raced = await deps.refunds.findByKey(tenantId, input.key);
    if (!raced) throw notRefundable();
    return replay(raced);
  }

  if (!(await deps.attempts.reserveRefund(tenantId, attempt.id, cents))) {
    await deps.refunds.setStatus(tenantId, refund.id, ['requested'], 'rejected', null, deps.clock.now());
    const current = await deps.attempts.findById(tenantId, attempt.id);
    throw refundExceedsBalance(Math.floor((current ? refundableCentsOf(current) : 0) / 100));
  }

  try {
    if ((await deps.wompi.voidTransaction(gateway.mode, gateway.privateKey, attempt.transactionId, cents)) === 'rejected') {
      await deps.attempts.releaseRefund(tenantId, attempt.id, cents);
      await deps.refunds.setStatus(tenantId, refund.id, ['requested'], 'rejected', null, deps.clock.now());
      throw refundRejected();
    }
  } catch (error) {
    if (error instanceof UpstreamError) throw paymentProviderError();
    throw error;
  }
  return toRequested(refund, available - cents);
};

export interface RefundActor {
  tenantId: string;
  userId: string;
}

export interface RefundInput {
  amountCop?: number | undefined;
  reason: string;
}

const MAX_REFUND_PESOS = 10_000_000_000;

/**
 * `POST /orders/{id}/refund`: reembolso total o parcial de un pedido pagado en línea. No cambia el estado del pedido: eso pasa
 * al confirmarse (webhook para el total; el owner para el parcial). Motivo y clave de idempotencia obligatorios.
 */
export const requestOrderRefund = async (
  deps: PaymentDeps,
  actor: RefundActor,
  orderId: string,
  input: RefundInput,
  idempotencyKey: string | undefined,
): Promise<RefundRequested> => {
  const { tenantId } = actor;
  await deps.gate.requireWritable(tenantId);

  const problems: FieldError[] = [];
  const reason = cleanRefundReason(input.reason);
  if (reason === null) problems.push({ field: 'reason', error: 'Escribe el motivo del reembolso (de 3 a 200 caracteres).' });
  if (idempotencyKey === undefined || !isValidIdempotencyKey(idempotencyKey)) {
    problems.push({ field: 'Idempotency-Key', error: 'Envía una clave de idempotencia de 8 a 200 caracteres.' });
  }
  const amountCop = input.amountCop;
  if (amountCop !== undefined && (!Number.isInteger(amountCop) || amountCop < 1 || amountCop > MAX_REFUND_PESOS)) {
    problems.push({ field: 'amountCop', error: 'Escribe un monto entero en pesos, mayor que cero.' });
  }
  if (problems.length > 0 || reason === null || idempotencyKey === undefined) throw validationFailed(problems);

  await deps.refundLimiter.hit(tenantId);
  const same = (existing: PaymentRefund): boolean =>
    existing.orderId === orderId && existing.reason === reason && existing.requestedAmountCop === (amountCop ?? null);

  // Repetir con la misma clave no depende del estado actual del pedido: devuelve el reembolso que ya existe.
  const already = await deps.refunds.findByKey(tenantId, idempotencyKey);
  if (already) {
    if (!same(already)) throw idempotencyKeyReused();
    const current = await deps.attempts.findById(tenantId, already.attemptId);
    return toRequested(already, current ? refundableCentsOf(current) : 0);
  }

  const order = await deps.orders.find(tenantId, orderId);
  const reference = await deps.orders.referenceOf(tenantId, orderId);
  if ((order.paymentStatus !== 'paid' && order.paymentStatus !== 'partially_refunded') || reference === null) throw notRefundable();
  const attempt = await deps.attempts.findByReference(tenantId, reference);
  if (!attempt) throw notRefundable();

  return submitRefund(deps, {
    tenantId,
    userId: actor.userId,
    orderId,
    attempt,
    amountCents: amountCop === undefined ? null : copToCents(amountCop),
    requestedAmountCop: amountCop ?? null,
    reason,
    key: idempotencyKey,
    sameRequest: same,
  });
};

/** `GET /orders/{id}/refunds`: historial y lo que aún se puede devolver. */
export const listOrderRefunds = async (deps: PaymentDeps, tenantId: string, orderId: string) => {
  const order = await deps.orders.find(tenantId, orderId);
  const items = await deps.refunds.listByOrder(tenantId, orderId);
  const reference = await deps.orders.referenceOf(tenantId, orderId);
  const attempt = reference === null ? null : await deps.attempts.findByReference(tenantId, reference);
  const open = order.paymentStatus === 'paid' || order.paymentStatus === 'partially_refunded';
  const refundableCents = open && attempt && attempt.status === 'approved' ? refundableCentsOf(attempt) : 0;
  return { refundableCop: Math.floor(refundableCents / 100), items: items.map(toRefundView) };
};

/**
 * `POST /orders/{id}/refunds/{refundId}/resolution` (solo owner): confirma o descarta un reembolso en curso. Confirmar suma lo
 * devuelto al pedido y recalcula los totales del contacto; descartar libera el monto reservado. Un solo ganador (compare-and-set).
 */
export const resolveOrderRefund = async (deps: PaymentDeps, actor: RefundActor, orderId: string, refundId: string, outcome: 'confirmed' | 'rejected') => {
  const { tenantId } = actor;
  await deps.gate.requireWritable(tenantId);
  const refund = await deps.refunds.find(tenantId, refundId);
  if (!refund || refund.orderId !== orderId) throw notFound();
  if (refund.status === outcome) return toRefundView(refund);
  if (refund.status !== 'requested') throw notRefundable();

  const now = deps.clock.now();
  if (!(await deps.refunds.setStatus(tenantId, refundId, ['requested'], outcome, actor.userId, now))) {
    const current = await deps.refunds.find(tenantId, refundId);
    if (current && current.status === outcome) return toRefundView(current);
    throw notRefundable();
  }
  if (outcome === 'rejected') {
    await deps.attempts.releaseRefund(tenantId, refund.attemptId, refund.amountCents);
  } else {
    if (!(await deps.orders.applyRefund(tenantId, orderId, refund.amountCents / 100))) {
      // El pedido ya no admite el reembolso: se deja como estaba para que alguien lo revise, no se pierde.
      await deps.refunds.setStatus(tenantId, refundId, ['confirmed'], 'requested', null, now);
      throw notRefundable();
    }
    await deps.incidents.resolveRefundedByTransaction(tenantId, refund.transactionId, now);
  }
  const updated = await deps.refunds.find(tenantId, refundId);
  if (!updated) throw notFound();
  return toRefundView(updated);
};
