import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { AppError, ERROR_CODES, alreadyPaid, invalidCredentials, notFound, notRefundable, orderNotEligible, paymentNotConfigured, paymentProviderError, refundRejected, unauthenticated } from '../../../shared/errors.js';
import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { newId } from '../../../shared/ids.js';
import { copToCents } from '../../../shared/money.js';
import { UpstreamError } from '../../../shared/http/httpClient.js';
import {
  PAYMENT_POLICY,
  buildCheckoutUrl,
  checkWompiKeyShapes,
  decideEvent,
  eventKindOf,
  keyHintOf,
  payableVerdict,
  referenceFor,
  verifyEventSignature,
} from '../domain/rules.js';
import { REFUNDABLE_INCIDENTS, type IncidentKind, type IncidentStatus, type PaymentIncident, type OrderView, PaymentAttempt, PaymentProviderView, ProviderRecord, WompiSecrets } from '../domain/types.js';
import type { AttemptStore, Clock, IncidentStore, PayableOrders, ProviderStore, StoreBridge, WebhookLimiter, WompiGateway, WriteGate } from './ports.js';

export interface PaymentDeps {
  providers: ProviderStore;
  attempts: AttemptStore;
  incidents: IncidentStore;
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
    refundRequestedAt: null,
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

  // Mueven dinero: aprobar y anular. Se confirman con la pasarela; un fallo de red se reintenta (503), una discrepancia se descarta.
  const movesMoney = decision.order?.kind === 'paid' || decision.order?.kind === 'refunded' || decision.attemptStatus === 'voided';
  if (deps.confirmTransactions && movesMoney && !(await confirmedByGateway(deps, record, attempt, tx.id, kind))) {
    await incident('unconfirmed');
    return 'ignored';
  }

  await deps.attempts.record(tenantId, attempt.id, decision.attemptStatus, tx.id, now);
  // La anulación confirmada cierra el incidente cuyo reembolso se había pedido.
  if (decision.attemptStatus === 'voided') await deps.incidents.resolveRefundedByTransaction(tenantId, tx.id, now);
  let applied = false;
  if (decision.order) applied = await deps.orders.apply(tenantId, attempt.orderId, decision.order);

  if (decision.order?.kind === 'paid') {
    await deps.attempts.expirePendingForOrder(tenantId, attempt.orderId, now, attempt.id);
    const order = await deps.orders.find(tenantId, attempt.orderId);
    if (applied && (order.orderStatus === 'cancelled' || order.orderStatus === 'returned')) {
      // El dinero llegó por un enlace que seguía vigente en la pasarela: queda pagado y alguien debe reembolsarlo.
      await incident('paid_on_cancelled');
    } else if (!applied && attempt.status !== 'approved' && order.paymentStatus !== 'pending') {
      // Otro cobro ya había pagado el pedido: este es un segundo pago.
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
  status: 'requested';
  requestedAt: string;
}

/**
 * Pide a Wompi anular una transacción aprobada con la llave privada del negocio (reembolso total). No cambia ningún estado:
 * el pedido pasa a `refunded` cuando Wompi lo confirma por su webhook (y el servidor lo confirma consultándola).
 */
const requestVoid = async (deps: PaymentDeps, tenantId: string, transactionId: string, amountCents: number): Promise<void> => {
  const record = await deps.providers.find(tenantId, 'wompi');
  if (!record) throw paymentNotConfigured();
  const privateKey = unseal(deps, tenantId, 'privateKey', record.sealed.privateKey);
  if (privateKey === null) throw paymentNotConfigured();
  try {
    if ((await deps.wompi.voidTransaction(record.mode, privateKey, transactionId, amountCents)) === 'rejected') throw refundRejected();
  } catch (error) {
    if (error instanceof UpstreamError) throw paymentProviderError();
    throw error;
  }
};

/** `POST /orders/{id}/refund`: reembolso total de un pedido pagado en línea. Idempotente. */
export const requestOrderRefund = async (deps: PaymentDeps, tenantId: string, orderId: string): Promise<RefundRequested> => {
  await deps.gate.requireWritable(tenantId);
  const order = await deps.orders.find(tenantId, orderId);
  const reference = await deps.orders.referenceOf(tenantId, orderId);
  if (order.paymentStatus !== 'paid' || reference === null) throw notRefundable();
  const attempt = await deps.attempts.findByReference(tenantId, reference);
  if (!attempt || attempt.status !== 'approved' || attempt.transactionId === null) throw notRefundable();
  if (attempt.refundRequestedAt) return { status: 'requested', requestedAt: attempt.refundRequestedAt.toISOString() };

  const now = deps.clock.now();
  await requestVoid(deps, tenantId, attempt.transactionId, attempt.amountCents);
  await deps.attempts.markRefundRequested(tenantId, attempt.id, now);
  // Si este mismo dinero tenía un incidente abierto (pedido cancelado y pagado), ya va en camino.
  await deps.incidents.markRefundRequestedByTransaction(tenantId, attempt.transactionId, now);
  return { status: 'requested', requestedAt: now.toISOString() };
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

/** `POST /payments/incidents/{id}/refund`: anula en la pasarela la transacción del incidente. Idempotente. */
export const requestIncidentRefund = async (deps: PaymentDeps, tenantId: string, incidentId: string): Promise<RefundRequested> => {
  await deps.gate.requireWritable(tenantId);
  const incident = await deps.incidents.find(tenantId, incidentId);
  if (!incident) throw notFound();
  if (!REFUNDABLE_INCIDENTS.includes(incident.kind) || incident.status === 'resolved') throw notRefundable();
  if (incident.status === 'refund_requested' && incident.refundRequestedAt) {
    return { status: 'requested', requestedAt: incident.refundRequestedAt.toISOString() };
  }
  const attempt = await deps.attempts.findByReference(tenantId, incident.reference);
  if (!attempt) throw notRefundable();

  const now = deps.clock.now();
  await requestVoid(deps, tenantId, incident.transactionId, attempt.amountCents);
  await deps.incidents.setStatus(tenantId, incidentId, ['open'], 'refund_requested', now);
  return { status: 'requested', requestedAt: now.toISOString() };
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
