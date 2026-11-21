import { z } from 'zod';
import { AppError, ERROR_CODES, unauthenticated } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { UpstreamError } from '../../../shared/http/httpClient.js';
import { decideEvent, eventKindOf, verifyEventSignature } from '../domain/rules.js';
import type { IncidentKind, PaymentAttempt, ProviderRecord } from '../domain/types.js';
import { unseal, type PaymentDeps } from './deps.js';

const eventSchema = z.object({
  event: z.string(),
  data: z.record(z.string(), z.unknown()),
  signature: z.object({ properties: z.array(z.string().max(100)).max(20), checksum: z.string().max(200) }),
  timestamp: z.number(),
});

const transactionSchema = z.object({
  id: z.string().min(1).max(200),
  status: z.string().min(1).max(40),
  reference: z.string().min(1).max(200),
  amount_in_cents: z.number().int(),
  currency: z.string().min(1).max(10),
});

export type EventResult = 'applied' | 'ignored';

const badRequest = (): AppError => new AppError(400, ERROR_CODES.badRequest, 'El evento no se pudo procesar.');

/** 503: no se pudo confirmar con la pasarela. Wompi reintenta los eventos que no reciben 200, así que no se pierde. */
const confirmationUnavailable = (): AppError =>
  new AppError(503, ERROR_CODES.unavailable, 'No se pudo confirmar el pago con la pasarela. Se reintentará.');

const recordIncident = async (
  deps: PaymentDeps,
  incident: { tenantId: string; orderId: string | null; kind: IncidentKind; reference: string; transactionId: string },
): Promise<void> => {
  await deps.incidents.record({ id: newId('pin'), ...incident, status: 'open', createdAt: deps.clock.now(), refundRequestedAt: null, resolvedAt: null });
};

/**
 * Consulta la transacción en la pasarela y comprueba que coincide con el evento: mismo estado, referencia, monto y moneda.
 * Un evento firmado no basta para mover dinero: la referencia no va entre las propiedades firmadas.
 */
const confirmedByGateway = async (
  deps: PaymentDeps,
  record: ProviderRecord,
  attempt: PaymentAttempt,
  transactionId: string,
  kind: ReturnType<typeof eventKindOf>,
): Promise<boolean> => {
  try {
    const remote = await deps.wompi.fetchTransaction(record.mode, transactionId);
    return (
      remote !== null &&
      eventKindOf(remote.status) === kind &&
      remote.reference === attempt.reference &&
      remote.amountCents === attempt.amountCents &&
      remote.currency === attempt.currency
    );
  } catch (error) {
    if (error instanceof UpstreamError) throw confirmationUnavailable();
    throw error;
  }
};

/**
 * Evento de Wompi para un negocio. Antes de nada se limita la frecuencia por IP; después la firma se verifica con el secreto de
 * eventos de ese negocio antes de leer nada más: sin firma válida, 401 y no se toca ningún dato. Es idempotente: repetir un evento,
 * o dos a la vez, da el mismo resultado (el intento y el pedido solo cambian con compare-and-set). El pedido pasa a pagado solo
 * por aquí, nunca por el retorno del navegador, y solo si la pasarela confirma la transacción al consultarla.
 * Un evento válido que no corresponde a ningún intento nuestro se ignora (200) para que Wompi no lo reintente. Lo que no encaja
 * con un pedido (monto distinto, pago de un pedido cancelado, cobro duplicado, transacción no confirmada) queda como incidente.
 */
export const handleWompiEvent = async (
  deps: PaymentDeps,
  tenantId: string,
  rawBody: Buffer,
  checksumHeader: string | undefined,
  ip: string,
): Promise<EventResult> => {
  await deps.webhookLimiter.hit(ip);
  const record = await deps.providers.find(tenantId, 'wompi');
  if (!record) throw unauthenticated();
  const eventsSecret = unseal(deps, tenantId, 'eventsSecret', record.sealed.eventsSecret);
  if (eventsSecret === null) throw unauthenticated();

  let json: unknown;
  try {
    json = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw badRequest();
  }
  const parsed = eventSchema.safeParse(json);
  if (!parsed.success) throw badRequest();
  if (!verifyEventSignature(parsed.data, eventsSecret, checksumHeader)) throw unauthenticated();

  if (parsed.data.event !== 'transaction.updated') return 'ignored';
  const transaction = transactionSchema.safeParse(parsed.data.data['transaction']);
  if (!transaction.success) return 'ignored';
  const tx = transaction.data;

  const attempt = await deps.attempts.findByReference(tenantId, tx.reference);
  if (!attempt) return 'ignored';
  const incident = (kind: IncidentKind): Promise<void> =>
    recordIncident(deps, { tenantId, orderId: attempt.orderId, kind, reference: attempt.reference, transactionId: tx.id });
  if (attempt.amountCents !== tx.amount_in_cents || tx.currency !== attempt.currency) {
    await incident('amount_mismatch');
    return 'ignored';
  }

  const now = deps.clock.now();
  const kind = eventKindOf(tx.status);
  const decision = decideEvent(kind, attempt, tx.id, now);
  if (!decision) return 'ignored';

  // S1: con un reembolso parcial en curso o confirmado, un VOIDED no se sabe si anula todo o es el aviso del parcial (Wompi aún sin
  // validar): no se mueve el estado ni se marca todo como devuelto; queda para revisión.
  if (decision.order?.kind === 'refunded' && (await deps.refunds.hasPartialByTransaction(tenantId, tx.id))) {
    await incident('unconfirmed');
    return 'ignored';
  }

  // Mueven dinero: aprobar y anular. Se confirman con la pasarela; un fallo de red se reintenta (503), una discrepancia se descarta.
  const movesMoney = decision.order?.kind === 'paid' || decision.order?.kind === 'refunded' || decision.attemptStatus === 'voided';
  if (deps.confirmTransactions && movesMoney && !(await confirmedByGateway(deps, record, attempt, tx.id, kind))) {
    await incident('unconfirmed');
    return 'ignored';
  }

  await deps.attempts.record(tenantId, attempt.id, decision.attemptStatus, tx.id, now);
  // La anulación confirmada cierra el incidente cuyo reembolso se había pedido.
  if (decision.attemptStatus === 'voided') {
    // Anulación total confirmada por la pasarela: lo devuelto cubre todo lo cobrado y los reembolsos en curso quedan confirmados.
    await deps.attempts.markFullyRefunded(tenantId, attempt.id);
    await deps.refunds.confirmRequestedByTransaction(tenantId, tx.id, now);
    await deps.incidents.resolveRefundedByTransaction(tenantId, tx.id, now);
  }
  let applied = false;
  if (decision.order) applied = await deps.orders.apply(tenantId, attempt.orderId, decision.order);

  if (decision.order?.kind === 'paid') {
    await deps.attempts.expirePendingForOrder(tenantId, attempt.orderId, now, attempt.id);
    const order = await deps.orders.find(tenantId, attempt.orderId);
    if (applied && (order.orderStatus === 'cancelled' || order.orderStatus === 'returned')) {
      // El dinero llegó por un enlace que seguía vigente en la pasarela: queda pagado y alguien debe reembolsarlo.
      await incident('paid_on_cancelled');
    } else if (!applied && attempt.status !== 'approved' && order.paymentStatus !== 'pending' && (await deps.orders.referenceOf(tenantId, attempt.orderId)) !== attempt.reference) {
      // Otro cobro (otra referencia) ya había pagado el pedido: este es un segundo pago. Un evento repetido o simultáneo del mismo
      // pago llega con la misma referencia y no es un duplicado.
      await incident('duplicate_payment');
    }
  }
  return applied ? 'applied' : 'ignored';
};
