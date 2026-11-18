import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { AppError, ERROR_CODES, alreadyPaid, invalidCredentials, notFound, orderNotEligible, paymentNotConfigured, paymentProviderError, unauthenticated } from '../../../shared/errors.js';
import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { newId } from '../../../shared/ids.js';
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
import type { OrderView, PaymentAttempt, PaymentProviderView, ProviderRecord, WompiSecrets } from '../domain/types.js';
import type { AttemptStore, Clock, PayableOrders, ProviderStore, StoreBridge, WompiGateway, WriteGate } from './ports.js';

export interface PaymentDeps {
  providers: ProviderStore;
  attempts: AttemptStore;
  wompi: WompiGateway;
  orders: PayableOrders;
  store: StoreBridge;
  cipher: FieldCipher;
  gate: WriteGate;
  clock: Clock;
  /** Base del Web Checkout de Wompi (`WOMPI_CHECKOUT_URL`). */
  checkoutBaseUrl: string;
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
  const active = await deps.attempts.findPendingByOrder(tenantId, order.id);
  if (active && active.expiresAt.getTime() > now.getTime() && active.amountCents === order.totalCop) return active;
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
    amountCents: order.totalCop,
    currency: 'COP',
    url: buildCheckoutUrl({
      checkoutBaseUrl: deps.checkoutBaseUrl,
      publicKey: record.publicKey,
      integritySecret,
      reference,
      amountCents: order.totalCop,
      currency: 'COP',
      expiresAt,
      redirectUrl: await deps.store.returnUrl(tenantId, order.id),
    }),
    status: 'pending',
    transactionId: null,
    expiresAt,
    createdAt: now,
    resolvedAt: null,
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

/**
 * Evento de Wompi para un negocio. La firma se verifica con el secreto de eventos de ese negocio antes de leer nada más; sin
 * firma válida, 401 y no se toca ningún dato. Es idempotente: repetir un evento da el mismo resultado (el intento y el pedido
 * solo cambian con compare-and-set). El pedido pasa a pagado solo por aquí, nunca por el retorno del navegador.
 * Un evento válido que no corresponde a ningún intento nuestro se ignora (200) para que Wompi no lo reintente.
 */
export const handleWompiEvent = async (deps: PaymentDeps, tenantId: string, rawBody: Buffer, checksumHeader: string | undefined): Promise<EventResult> => {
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
  if (!attempt || attempt.amountCents !== tx.amount_in_cents || tx.currency !== attempt.currency) return 'ignored';

  const now = deps.clock.now();
  const decision = decideEvent(eventKindOf(tx.status), attempt, tx.id, now);
  if (!decision) return 'ignored';

  await deps.attempts.record(tenantId, attempt.id, decision.attemptStatus, tx.id, now);
  let applied = false;
  if (decision.order) applied = await deps.orders.apply(tenantId, attempt.orderId, decision.order);
  if (decision.order?.kind === 'paid') await deps.attempts.expirePendingForOrder(tenantId, attempt.orderId, now, attempt.id);
  return applied ? 'applied' : 'ignored';
};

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
