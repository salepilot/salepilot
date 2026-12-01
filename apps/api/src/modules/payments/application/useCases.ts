import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { AppError, ERROR_CODES, alreadyPaid, invalidCredentials, notFound, idempotencyKeyReused, notRefundable, orderNotEligible, paymentNotConfigured, paymentProviderError, refundExceedsBalance, refundLimitReached, refundRejected, unauthenticated, validationFailed, type FieldError } from '../../../shared/errors.js';
import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { newId } from '../../../shared/ids.js';
import { copToCents } from '../../../shared/money.js';
import { UpstreamError } from '../../../shared/http/httpClient.js';
import {
  PAYMENT_POLICY,
  buildCheckoutUrl,
  cleanRefundReason,
  isValidIdempotencyKey,
  checkWompiKeyShapes,
  decideEvent,
  eventKindOf,
  keyHintOf,
  payableVerdict,
  referenceFor,
  verifyEventSignature,
} from '../domain/rules.js';
import { REFUNDABLE_INCIDENTS, type IncidentKind, type IncidentStatus, type PaymentIncident, type PaymentRefund, type RefundStatus, type OrderView, PaymentAttempt, PaymentProviderView, ProviderRecord, WompiSecrets } from '../domain/types.js';
import type { AttemptStore, Clock, IncidentStore, PayableOrders, ProviderStore, RefundLimiter, RefundStore, StoreBridge, WebhookLimiter, WompiGateway, WriteGate } from './ports.js';

export interface PaymentDeps {
  providers: ProviderStore;
  attempts: AttemptStore;
  incidents: IncidentStore;
  refunds: RefundStore;
  refundLimiter: RefundLimiter;
  webhookLimiter: WebhookLimiter;
  wompi: WompiGateway;
  orders: PayableOrders;
  store: StoreBridge;
  cipher: FieldCipher;
  gate: WriteGate;
  clock: Clock;
  /** Base del Web Checkout de Wompi (`WOMPI_CHECKOUT_URL`). */
  checkoutBaseUrl: string;
  /**
   * Antes de marcar `paid` o `refunded` se consulta la transacción directamente en la pasarela y debe coincidir con el evento.
   * Solo se apaga si la consulta de Wompi resultara incompatible al validar con una cuenta real.
   */
  confirmTransactions: boolean;
}

type SettingsView = Awaited<ReturnType<StoreBridge['settings']>>;

const FIELD = {
  privateKey: 'wompi.privateKey',
  eventsSecret: 'wompi.eventsSecret',
  integritySecret: 'wompi.integritySecret',
} as const;

const NOT_CONNECTED = (provider: PaymentProviderView['provider']): PaymentProviderView => ({
  provider,
  status: 'not_connected',
  mode: null,
  keyHint: null,
  lastVerifiedAt: null,
});

const toProviderView = (record: ProviderRecord): PaymentProviderView => ({
  provider: 'wompi',
  status: record.status,
  mode: record.mode,
  keyHint: record.keyHint,
  lastVerifiedAt: record.lastVerifiedAt ? record.lastVerifiedAt.toISOString() : null,
});

/** Estado de cada pasarela del negocio, sin llaves. Mercado Pago aún no está implementado: siempre `not_connected`. */
export const listProviderViews = async (providers: ProviderStore, tenantId: string): Promise<PaymentProviderView[]> => {
  const wompi = await providers.find(tenantId, 'wompi');
  return [wompi ? toProviderView(wompi) : NOT_CONNECTED('wompi'), NOT_CONNECTED('mercadopago')];
};

const connectedWompi = async (deps: PaymentDeps, tenantId: string): Promise<ProviderRecord | null> => {
  const record = await deps.providers.find(tenantId, 'wompi');
  return record && record.status === 'connected' ? record : null;
};

/** Pasarela lista para cobrar. La usa el carrito para ofrecer `hosted_redirect`. */
export const hasConnectedGateway = async (providers: ProviderStore, tenantId: string): Promise<boolean> => {
  const record = await providers.find(tenantId, 'wompi');
  return record !== null && record.status === 'connected';
};

/**
 * Descifra un secreto. Sin llave de cifrado configurada (503) el error sale tal cual: no es culpa de las llaves de la persona.
 * Cualquier otro fallo (valor alterado, llave maestra cambiada) significa que lo guardado ya no se puede leer.
 */
const unseal = (deps: PaymentDeps, tenantId: string, field: keyof typeof FIELD, sealed: string): string | null => {
  try {
    return deps.cipher.decrypt({ tenantId, field: FIELD[field] }, sealed);
  } catch (error) {
    if (error instanceof AppError) throw error;
    return null;
  }
};

const askWompi = async (deps: PaymentDeps, record: Pick<ProviderRecord, 'mode' | 'publicKey'>): Promise<'valid' | 'rejected'> => {
  try {
    return await deps.wompi.checkMerchant(record.mode, record.publicKey);
  } catch (error) {
    if (error instanceof UpstreamError) throw paymentProviderError();
    throw error;
  }
};

// ---------------------------------------------------------------------------
// Conectar, verificar y desconectar (panel, solo owner)
// ---------------------------------------------------------------------------

/**
 * Guarda las llaves de Wompi: primero lo que se sabe sin salir a la red (forma y modo), luego Wompi reconoce la llave pública
 * y por último se cifran por campo. Nada de esto se registra ni se devuelve.
 */
export const saveWompiCredentials = async (deps: PaymentDeps, tenantId: string, input: WompiSecrets): Promise<PaymentProviderView> => {
  await deps.gate.requireWritable(tenantId);
  const secrets: WompiSecrets = {
    publicKey: input.publicKey.trim(),
    privateKey: input.privateKey.trim(),
    eventsSecret: input.eventsSecret.trim(),
    integritySecret: input.integritySecret.trim(),
  };
  const { mode, problems } = checkWompiKeyShapes(secrets);
  if (mode === null || problems.length > 0) throw invalidCredentials(problems);

  if ((await askWompi(deps, { mode, publicKey: secrets.publicKey })) === 'rejected') {
    throw invalidCredentials([{ field: 'publicKey', error: 'Wompi no reconoce esta llave pública.' }]);
  }

  const now = deps.clock.now();
  const existing = await deps.providers.find(tenantId, 'wompi');
  const record: ProviderRecord = {
    tenantId,
    provider: 'wompi',
    status: 'connected',
    mode,
    keyHint: keyHintOf(secrets.publicKey),
    lastVerifiedAt: now,
    publicKey: secrets.publicKey,
    sealed: {
      privateKey: deps.cipher.encrypt({ tenantId, field: FIELD.privateKey }, secrets.privateKey),
      eventsSecret: deps.cipher.encrypt({ tenantId, field: FIELD.eventsSecret }, secrets.eventsSecret),
      integritySecret: deps.cipher.encrypt({ tenantId, field: FIELD.integritySecret }, secrets.integritySecret),
    },
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await deps.providers.upsert(record);
  // Los enlaces ya entregados llevan la firma de las llaves anteriores: se cierran y se generan de nuevo al cobrar.
  if (existing) await closeTenantAttempts(deps, tenantId);
  return toProviderView(record);
};

/**
 * Vuelve a comprobar una pasarela guardada: que sus secretos se puedan leer y que Wompi siga reconociendo la llave pública.
 * `rejected` o secretos ilegibles la dejan en `invalid_credentials`; un fallo de red no cambia nada (se avisa con 502).
 */
const recheck = async (deps: PaymentDeps, record: ProviderRecord): Promise<ProviderRecord['status']> => {
  const readable = (['privateKey', 'eventsSecret', 'integritySecret'] as const).every(
    (field) => unseal(deps, record.tenantId, field, record.sealed[field]) !== null,
  );
  if (!readable) return 'invalid_credentials';
  return (await askWompi(deps, record)) === 'valid' ? 'connected' : 'invalid_credentials';
};

const applyStatus = async (deps: PaymentDeps, record: ProviderRecord, status: ProviderRecord['status']): Promise<ProviderRecord> => {
  const now = deps.clock.now();
  await deps.providers.setStatus(record.tenantId, 'wompi', status, now);
  // Una pasarela inválida no cuenta como método de pago: si era el único, la tienda publicada vuelve a borrador.
  if (status === 'invalid_credentials') await deps.store.revertIfNoPaymentMethod(record.tenantId);
  return { ...record, status, lastVerifiedAt: now };
};

export const verifyPaymentProvider = async (deps: PaymentDeps, tenantId: string, provider: PaymentProviderView['provider']): Promise<PaymentProviderView> => {
  await deps.gate.requireWritable(tenantId);
  const record = provider === 'wompi' ? await deps.providers.find(tenantId, 'wompi') : null;
  if (!record) throw notFound();
  return toProviderView(await applyStatus(deps, record, await recheck(deps, record)));
};

export const disconnectPaymentProvider = async (deps: PaymentDeps, tenantId: string, provider: PaymentProviderView['provider']): Promise<SettingsView> => {
  await deps.gate.requireWritable(tenantId);
  if (provider !== 'wompi' || !(await deps.providers.remove(tenantId, 'wompi'))) throw notFound();
  // Sin pasarela sus eventos darían 401: los cobros pendientes se cierran en lugar de quedar colgados hasta vencer.
  await closeTenantAttempts(deps, tenantId);
  await deps.store.revertIfNoPaymentMethod(tenantId);
  return deps.store.settings(tenantId);
};

// ---------------------------------------------------------------------------
// Cobrar un pedido
// ---------------------------------------------------------------------------

const newSuffix = (): string => randomBytes(4).toString('hex');

/**
 * Intento de cobro vigente del pedido: el que ya existe si sigue vigente (pulsar dos veces no genera dos cobros) o uno nuevo.
 * Un intento vencido se cierra antes de crear el siguiente. Si dos peticiones lo crean a la vez gana una y la otra lo lee.
 */
const ensureAttempt = async (deps: PaymentDeps, tenantId: string, order: OrderView, record: ProviderRecord): Promise<PaymentAttempt> => {
  const now = deps.clock.now();
  // `Order.totalCop` está en pesos; la pasarela cobra en centavos.
  const amountCents = copToCents(order.totalCop);
  const active = await deps.attempts.findPendingByOrder(tenantId, order.id);
  if (active && active.expiresAt.getTime() > now.getTime() && active.amountCents === amountCents) return active;
  if (active) await deps.attempts.expire(tenantId, active.id, now);

  const integritySecret = unseal(deps, tenantId, 'integritySecret', record.sealed.integritySecret);
  if (integritySecret === null) throw paymentNotConfigured();

  const reference = referenceFor(order.orderNumber, newSuffix());
  const expiresAt = new Date(now.getTime() + PAYMENT_POLICY.linkTtlMinutes * 60_000);
  const attempt: PaymentAttempt = {
    id: newId('pat'),
    tenantId,
    orderId: order.id,
    provider: 'wompi',
    reference,
    amountCents,
    currency: 'COP',
    url: buildCheckoutUrl({
      checkoutBaseUrl: deps.checkoutBaseUrl,
      publicKey: record.publicKey,
      integritySecret,
      reference,
      amountCents,
      currency: 'COP',
      expiresAt,
      redirectUrl: await deps.store.returnUrl(tenantId, order.id),
    }),
    status: 'pending',
    transactionId: null,
    expiresAt,
    createdAt: now,
    resolvedAt: null,
    refundReservedCents: 0,
  };
  if ((await deps.attempts.insert(attempt)) === 'created') return attempt;
  const winner = await deps.attempts.findPendingByOrder(tenantId, order.id);
  if (!winner) throw paymentProviderError();
  return winner;
};

/**
 * Dirección de pago de un pedido que la persona eligió pagar en línea (la usa `completeCheckout`, también al repetir la
 * llamada). `null` si el pedido no es de pasarela, ya no admite cobro o la pasarela ya no está conectada: el pedido sigue
 * pendiente y el negocio puede generar un enlace de pago.
 */
export const hostedPaymentUrl = async (deps: PaymentDeps, tenantId: string, order: OrderView): Promise<string | null> => {
  if (order.paymentMethodKind !== 'hosted_redirect' || payableVerdict(order) !== 'payable') return null;
  const record = await connectedWompi(deps, tenantId);
  return record ? (await ensureAttempt(deps, tenantId, order, record)).url : null;
};

/** `POST /orders/{id}/payment-link`: el negocio ofrece el cobro dentro de la conversación. */
export const createOrderPaymentLink = async (
  deps: PaymentDeps,
  tenantId: string,
  orderId: string,
): Promise<{ url: string; expiresAt: string; order: OrderView }> => {
  await deps.gate.requireWritable(tenantId);
  const order = await deps.orders.find(tenantId, orderId);
  const verdict = payableVerdict(order);
  if (verdict === 'already_paid') throw alreadyPaid();
  if (verdict === 'not_eligible') throw orderNotEligible();
  const record = await connectedWompi(deps, tenantId);
  if (!record) throw paymentNotConfigured();
  const attempt = await ensureAttempt(deps, tenantId, order, record);
  return { url: attempt.url, expiresAt: attempt.expiresAt.toISOString(), order };
};

// ---------------------------------------------------------------------------
// Webhook de Wompi
// ---------------------------------------------------------------------------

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

/** Cancelar un pedido cierra sus cobros pendientes: no se ofrece un enlace nuevo ni se reutiliza el anterior. */
export const closeOrderAttempts = async (deps: PaymentDeps, tenantId: string, orderId: string): Promise<void> => {
  await deps.attempts.expirePendingForOrder(tenantId, orderId, deps.clock.now(), null);
};

/** Cierra todos los cobros pendientes de un negocio y deja sus pedidos en `expired` (se pueden volver a cobrar con un enlace nuevo). */
const closeTenantAttempts = async (deps: PaymentDeps, tenantId: string): Promise<void> => {
  const now = deps.clock.now();
  for (;;) {
    const pending = await deps.attempts.listPendingByTenant(tenantId, PAYMENT_POLICY.closeBatch);
    if (pending.length === 0) return;
    for (const attempt of pending) {
      if (await deps.attempts.expire(tenantId, attempt.id, now)) {
        await deps.orders.apply(tenantId, attempt.orderId, { kind: 'expired' });
      }
    }
  }
};

// ---------------------------------------------------------------------------
// Reembolsos e incidentes (panel, owner y admin)
// ---------------------------------------------------------------------------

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

interface RefundSubmission {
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
const submitRefund = async (deps: PaymentDeps, input: RefundSubmission): Promise<RefundRequested> => {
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
  // Reembolsar no depende del plan: devolver dinero a quien compró es una obligación del negocio.
  const { tenantId } = actor;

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
  // Si el efecto no se aplica, el reembolso vuelve a «en curso»: así repetir la solicitud lo completa en lugar de darlo
  // por hecho.
  const reopen = async (): Promise<void> => {
    await deps.refunds.setStatus(tenantId, refundId, [outcome], 'requested', null, now);
  };
  let applied: boolean;
  try {
    if (outcome === 'rejected') {
      await deps.attempts.releaseRefund(tenantId, refund.attemptId, refund.amountCents);
      applied = true;
    } else {
      applied = await deps.orders.applyRefund(tenantId, orderId, refund.amountCents / 100);
    }
  } catch (error) {
    await reopen();
    throw error;
  }
  if (!applied) {
    // El pedido ya no admite el reembolso: se deja como estaba para que alguien lo revise, no se pierde.
    await reopen();
    throw notRefundable();
  }
  if (outcome === 'confirmed') await deps.incidents.resolveRefundedByTransaction(tenantId, refund.transactionId, now);
  const updated = await deps.refunds.find(tenantId, refundId);
  if (!updated) throw notFound();
  return toRefundView(updated);
};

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
    key: await incidentRefundKey(deps, tenantId, incident.id),
    sameRequest: () => true,
  });
  // Un reembolso que la pasarela rechazó no movió dinero: el incidente sigue abierto.
  if (result.status !== 'rejected') await deps.incidents.setStatus(tenantId, incidentId, ['open'], 'refund_requested', deps.clock.now());
  return result;
};

/**
 * Clave del reembolso de un incidente: la misma mientras haya uno vigente (dos clics no devuelven dos veces) y una
 * nueva cuando el anterior fue rechazado, para poder volver a pedirlo.
 */
const incidentRefundKey = async (deps: PaymentDeps, tenantId: string, incidentId: string): Promise<string> => {
  let key = `incident:${incidentId}`;
  for (let attempt = 2; attempt <= PAYMENT_POLICY.maxRefundsPerOrder; attempt += 1) {
    if ((await deps.refunds.findByKey(tenantId, key))?.status !== 'rejected') break;
    key = `incident:${incidentId}:${attempt}`;
  }
  return key;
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

// ---------------------------------------------------------------------------
// Trabajos programados
// ---------------------------------------------------------------------------

/** Wompi no avisa cuando vence una dirección de cobro: el servidor cierra los intentos vencidos y marca el pedido `expired`. */
export const expireStaleAttempts = async (deps: PaymentDeps): Promise<{ expired: number }> => {
  const now = deps.clock.now();
  let expired = 0;
  for (const attempt of await deps.attempts.listExpired(now, PAYMENT_POLICY.expireBatch)) {
    if (!(await deps.attempts.expire(attempt.tenantId, attempt.id, now))) continue;
    await deps.orders.apply(attempt.tenantId, attempt.orderId, { kind: 'expired' });
    expired += 1;
  }
  return { expired };
};

/** Verificación diaria (PROPUESTA ajustable): marca `invalid_credentials` solo si Wompi las rechaza; un fallo de red no cambia nada. */
export const verifyConnectedProviders = async (deps: PaymentDeps): Promise<{ checked: number; invalidated: number; skipped: number }> => {
  const summary = { checked: 0, invalidated: 0, skipped: 0 };
  for (const record of await deps.providers.listConnectedOldestFirst(PAYMENT_POLICY.verifyBatch)) {
    try {
      const status = await recheck(deps, record);
      await applyStatus(deps, record, status);
      summary.checked += 1;
      if (status === 'invalid_credentials') summary.invalidated += 1;
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      summary.skipped += 1;
    }
  }
  return summary;
};
