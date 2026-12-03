import { z } from 'zod';
import {
  AppError,
  ERROR_CODES,
  billingUnavailable,
  idempotencyKeyReused,
  noPaidSubscription,
  planDowngradeBlocked,
  renewalNotDue,
  samePlan,
  unauthenticated,
  validationFailed,
} from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { copToCents } from '../../../shared/money.js';
import { UpstreamError } from '../../../shared/http/httpClient.js';
import { buildCheckoutUrl, eventKindOf, verifyEventSignature } from '../../../shared/wompi/signing.js';
import type { RemoteTransaction } from '../../../shared/wompi/transactions.js';
import { randomBytes } from 'node:crypto';
import {
  BILLING_POLICY,
  PLAN_CATALOG,
  TIER_OF,
  isPlanId,
  type LimitKey,
  type PaidTier,
} from '../domain/catalog.js';
import {
  chargeKindFor,
  decideChargeEvent,
  fingerprintOf,
  graceEndsAtOf,
  isPaidPlanId,
  needsRenewalNotice,
  periodAfterCharge,
  quoteRenewal,
  quoteSubscribe,
  quoteUpgrade,
  type BillingCharge,
  type ChargeQuote,
  type PaidPlanId,
} from '../domain/billing.js';
import { addDays } from '../domain/periods.js';
import { effectiveStatus, type BillingInterval } from '../domain/subscription.js';
import type { ChargeStore } from './ports.js';
import { loadSubscription, type PlansDeps } from './service.js';

/** La cuenta de Wompi de la PLATAFORMA (no la de cada negocio). */
export interface BillingAccount {
  publicKey: string;
  integritySecret: string;
  eventsSecret: string;
  checkoutBaseUrl: string;
}

/** Wompi de la plataforma. `account` es `null` mientras no estén las llaves: contratar, renovar y subir de plan responden 503. */
export interface BillingGateway {
  account: BillingAccount | null;
  /** Consulta la transacción en la pasarela; `null` si no la conoce. Lanza `UpstreamError` por red, tiempo o 5xx. */
  fetchTransaction(transactionId: string): Promise<RemoteTransaction | null>;
}

export interface RenewalNotice {
  planName: string;
  periodEnd: Date;
  /** `true` si el periodo ya venció (está en gracia). */
  lapsed: boolean;
  graceEndsAt: Date;
  panelUrl: string;
}

/** Avisa a quienes administran el negocio. Lo implementa `compose.ts` con el correo y el equipo; los errores no rompen el trabajo. */
export interface RenewalNotifier {
  notify(tenantId: string, notice: RenewalNotice): Promise<void>;
}

export interface BillingDeps extends PlansDeps {
  charges: ChargeStore;
  gateway: BillingGateway;
  /** Página del panel a la que vuelve la persona tras pagar (`…/subscription`). */
  returnUrl: string;
  /** Antes de aplicar un pago o una anulación se consulta la transacción en Wompi y debe coincidir con el evento. */
  confirmTransactions: boolean;
  webhookLimiter: { hit(ip: string): Promise<void> };
  notifier: RenewalNotifier;
}

const requireAccount = (deps: BillingDeps): BillingAccount => {
  if (!deps.gateway.account) throw billingUnavailable();
  return deps.gateway.account;
};

const planMismatch = (): AppError =>
  new AppError(409, ERROR_CODES.planMismatch, 'Para cambiar de plan usa «Cambiar de plan»; aquí solo se paga el plan que tienes.');

const paidPlanOf = (planId: string): PaidPlanId => {
  if (!isPlanId(planId) || !isPaidPlanId(planId)) {
    throw validationFailed([{ field: 'planId', error: 'Elige un plan de pago.' }]);
  }
  return planId;
};

const newReference = (): string => `SP-${randomBytes(8).toString('hex')}`;

const isExpired = (charge: BillingCharge, now: Date): boolean => charge.expiresAt.getTime() <= now.getTime();

// ---------------------------------------------------------------------------
// Cobro: crear la sesión de pago alojado
// ---------------------------------------------------------------------------

/**
 * Crea (o devuelve) el cobro y su dirección de pago. Un negocio tiene a lo sumo un cobro pendiente: pedir lo mismo devuelve el que
 * ya existe (pulsar dos veces no genera dos cobros) y pedir otra cosa cierra el anterior. Con la misma clave de idempotencia y los
 * mismos datos devuelve la misma sesión; con otros datos, 409. Si dos peticiones lo crean a la vez gana una y la otra lo lee.
 */
const openCharge = async (deps: BillingDeps, tenantId: string, quote: ChargeQuote, idempotencyKey: string): Promise<BillingCharge> => {
  const account = requireAccount(deps);
  const now = deps.clock.now();
  const amountCents = copToCents(quote.amountCop);
  if (quote.amountCop < BILLING_POLICY.minChargeCop) {
    // Un precio por debajo del mínimo de la pasarela es una configuración errónea de precios, no algo que la persona pueda arreglar.
    throw billingUnavailable();
  }
  const fingerprint = fingerprintOf({ kind: quote.kind, planId: quote.planId, interval: quote.interval, amountCents });
  // La clave identifica lo que se quiere pagar (tipo, plan y periodo); el monto puede variar entre dos intentos (cambió el precio).
  const intent = (value: string): string => value.split(':').slice(0, 3).join(':');

  const byKey = await deps.charges.findByKey(tenantId, idempotencyKey);
  if (byKey) {
    if (intent(byKey.fingerprint) !== intent(fingerprint) || byKey.status !== 'pending' || isExpired(byKey, now)) throw idempotencyKeyReused();
    return byKey;
  }

  const pending = await deps.charges.findPending(tenantId);
  if (pending) {
    if (pending.fingerprint === fingerprint && !isExpired(pending, now)) return pending;
    await deps.charges.expire(tenantId, pending.id, now);
  }

  const reference = newReference();
  const expiresAt = new Date(now.getTime() + BILLING_POLICY.linkTtlMinutes * 60_000);
  const charge: BillingCharge = {
    id: newId('chg'),
    tenantId,
    kind: quote.kind,
    planId: quote.planId,
    interval: quote.interval,
    amountCents,
    currency: 'COP',
    reference,
    url: buildCheckoutUrl({
      checkoutBaseUrl: account.checkoutBaseUrl,
      publicKey: account.publicKey,
      integritySecret: account.integritySecret,
      reference,
      amountCents,
      currency: 'COP',
      expiresAt,
      redirectUrl: `${deps.returnUrl}?checkout=${encodeURIComponent(reference)}`,
    }),
    status: 'pending',
    transactionId: null,
    idempotencyKey,
    fingerprint,
    expiresAt,
    createdAt: now,
    resolvedAt: null,
    appliedAt: null,
  };
  if ((await deps.charges.insert(charge)) === 'created') return charge;
  // Perdió la carrera: otra petición creó el cobro con esta clave o dejó uno pendiente.
  const winner = (await deps.charges.findByKey(tenantId, idempotencyKey)) ?? (await deps.charges.findPending(tenantId));
  if (!winner) throw billingUnavailable();
  return winner;
};

const requestSchema = z.object({
  planId: z.string().min(1).max(40),
  interval: z.enum(['month', 'year']).optional(),
});

/**
 * `POST /billing/checkout-sessions`: contratar (desde la prueba, el plan gratuito o una suscripción terminada) o renovar. El
 * cobro es de UN periodo; el acceso lo activa el webhook, nunca el regreso del navegador.
 */
export const createCheckoutSession = async (
  deps: BillingDeps,
  tenantId: string,
  input: { planId: string; interval?: BillingInterval | undefined },
  idempotencyKey: string,
): Promise<{ url: string; amountCop: number }> => {
  requireAccount(deps);
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) throw validationFailed([{ field: 'planId', error: 'Elige un plan de pago.' }]);
  const planId = paidPlanOf(parsed.data.planId);
  const now = deps.clock.now();
  const record = await loadSubscription(deps, tenantId);
  const status = effectiveStatus(record, now);
  const kind = chargeKindFor(record, status, now);
  if (kind === null) throw renewalNotDue();
  const book = await deps.prices.current(now);
  const interval = parsed.data.interval ?? record.billingInterval ?? 'month';

  let quote: ChargeQuote;
  if (kind === 'renewal') {
    // Renovar es pagar el plan que sigue: el actual o el que se programó bajar. Cambiar de plan tiene su propia operación.
    const target = record.pendingPlan === null ? record.planId : PLAN_ID_OF_TIER[record.pendingPlan];
    if (planId !== target) throw planMismatch();
    quote = quoteRenewal(record, planId, interval, now, book);
  } else {
    quote = quoteSubscribe(record, planId, interval, now, book);
  }
  const charge = await openCharge(deps, tenantId, quote, idempotencyKey);
  return { url: charge.url, amountCop: Math.round(charge.amountCents / 100) };
};

const PLAN_ID_OF_TIER: Readonly<Record<PaidTier, PaidPlanId>> = { pro: 'plan_pro', business: 'plan_business' };
const RANK: Readonly<Record<PaidPlanId, number>> = { plan_pro: 1, plan_business: 2 };

/** Cupos que se miden por existencia (no por mes): los que un plan más bajo puede no admitir. */
const STRUCTURAL_LIMITS: readonly LimitKey[] = ['seats', 'channels', 'connectors', 'booking.professionals'];

export interface ChangePlanResult {
  mode: 'immediate' | 'period_end';
  effectiveAt: string;
  checkoutUrl: string | null;
  amountCop: number | null;
}

/**
 * `POST /billing/subscription/change-plan` para quien ya paga. Una bajada se programa para el fin del periodo (sin cobro) tras
 * comprobar que el uso actual cabe en el plan de destino. Una subida cobra la diferencia del periodo en curso por un pago alojado y
 * el plan nuevo rige cuando la pasarela lo confirma; si la diferencia es menor al mínimo de la pasarela, rige de inmediato.
 * Pedir el plan actual cancela una bajada programada.
 */
export const changePlan = async (deps: BillingDeps, tenantId: string, input: { planId: string }, idempotencyKey: string): Promise<ChangePlanResult> => {
  const target = paidPlanOf(input.planId);
  const now = deps.clock.now();
  const record = await loadSubscription(deps, tenantId);
  if (record.manual || effectiveStatus(record, now) !== 'active' || record.currentPeriodEnd === null || !isPaidPlanId(record.planId)) throw noPaidSubscription();
  const end = record.currentPeriodEnd;

  if (target === record.planId) {
    if (record.pendingPlan === null) throw samePlan();
    await deps.store.setPendingPlan(tenantId, null, null);
    return { mode: 'immediate', effectiveAt: now.toISOString(), checkoutUrl: null, amountCop: null };
  }

  if (RANK[target] < RANK[record.planId]) {
    const book = await deps.prices.current(now);
    const usage = await deps.usage.current(tenantId, now);
    for (const key of STRUCTURAL_LIMITS) {
      const planLimit = book.entitlements[target].limits[key];
      const currentUsage = usage[key] ?? 0;
      if (currentUsage > planLimit) throw planDowngradeBlocked({ metric: key, currentUsage, planLimit });
    }
    await deps.store.setPendingPlan(tenantId, TIER_OF[target] === 'pro' ? 'pro' : 'business', end);
    return { mode: 'period_end', effectiveAt: end.toISOString(), checkoutUrl: null, amountCop: null };
  }

  const quote = quoteUpgrade(record, target, now, await deps.prices.current(now));
  if (quote === null) throw noPaidSubscription();
  if (quote.amountCop < BILLING_POLICY.minChargeCop) {
    // Diferencia menor al mínimo de la pasarela: rige ya, sin cobro (el servidor lo decide, no el navegador).
    const period = periodAfterCharge(record, { kind: 'upgrade', planId: target, interval: quote.interval }, now);
    await deps.store.applyPaidPeriod(tenantId, newId('chg'), period);
    return { mode: 'immediate', effectiveAt: now.toISOString(), checkoutUrl: null, amountCop: null };
  }
  const charge = await openCharge(deps, tenantId, quote, idempotencyKey);
  return { mode: 'immediate', effectiveAt: now.toISOString(), checkoutUrl: charge.url, amountCop: Math.round(charge.amountCents / 100) };
};

// ---------------------------------------------------------------------------
// Historial de cobros
// ---------------------------------------------------------------------------

export interface InvoiceItem {
  id: string;
  issuedAt: string;
  amountCop: number;
  status: 'paid' | 'open' | 'failed' | 'refunded';
  documentUrl: null;
}

/** Los cobros del negocio, del más reciente al más antiguo. Un enlace vencido sin pago no es un cobro: no se lista. */
export const listInvoices = async (deps: BillingDeps, tenantId: string): Promise<InvoiceItem[]> => {
  const now = deps.clock.now();
  const items: InvoiceItem[] = [];
  for (const charge of await deps.charges.list(tenantId, 100)) {
    if (charge.status === 'expired' || (charge.status === 'pending' && isExpired(charge, now))) continue;
    const status = charge.status === 'approved' ? 'paid' : charge.status === 'pending' ? 'open' : charge.status === 'voided' ? 'refunded' : 'failed';
    items.push({ id: charge.id, issuedAt: (charge.resolvedAt ?? charge.createdAt).toISOString(), amountCop: Math.round(charge.amountCents / 100), status, documentUrl: null });
  }
  return items;
};

// ---------------------------------------------------------------------------
// Webhook de Wompi (cuenta de la plataforma)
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

export type BillingEventResult = 'applied' | 'ignored';

const badRequest = (): AppError => new AppError(400, ERROR_CODES.badRequest, 'El evento no se pudo procesar.');

/** 503: no se pudo confirmar con la pasarela. Wompi reintenta los eventos que no reciben 200, así que no se pierde. */
const confirmationUnavailable = (): AppError =>
  new AppError(503, ERROR_CODES.unavailable, 'No se pudo confirmar el pago con la pasarela. Se reintentará.');

/** Aplica el cobro aprobado a la suscripción. Idempotente: el mismo cobro nunca extiende el periodo dos veces. */
const applyApproved = async (deps: BillingDeps, charge: BillingCharge): Promise<void> => {
  const now = deps.clock.now();
  const record = await loadSubscription(deps, charge.tenantId);
  await deps.store.applyPaidPeriod(charge.tenantId, charge.id, periodAfterCharge(record, charge, now));
  await deps.charges.markApplied(charge.tenantId, charge.id, now);
};

/**
 * Evento de Wompi para un cobro de suscripción. Primero se limita la frecuencia por IP; después la firma se verifica con el secreto
 * de eventos de la plataforma antes de tocar nada: sin firma válida, 401. El cobro se encuentra por su referencia (el webhook no
 * trae sesión). Es idempotente: repetir un evento, o dos a la vez, da el mismo resultado (el cobro cambia solo con compare-and-set
 * y el periodo se aplica una vez por cobro). El acceso se activa solo por aquí, nunca por el regreso del navegador, y solo si la
 * pasarela confirma la transacción al consultarla. Un evento válido sin cobro propio, o con otro monto o moneda, se ignora (200).
 */
export const handleBillingEvent = async (deps: BillingDeps, rawBody: Buffer, checksumHeader: string | undefined, ip: string): Promise<BillingEventResult> => {
  await deps.webhookLimiter.hit(ip);
  const account = deps.gateway.account;
  if (!account) throw unauthenticated();

  let json: unknown;
  try {
    json = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw badRequest();
  }
  const parsed = eventSchema.safeParse(json);
  if (!parsed.success) throw badRequest();
  if (!verifyEventSignature(parsed.data, account.eventsSecret, checksumHeader)) throw unauthenticated();

  if (parsed.data.event !== 'transaction.updated') return 'ignored';
  const transaction = transactionSchema.safeParse(parsed.data.data['transaction']);
  if (!transaction.success) return 'ignored';
  const tx = transaction.data;

  const charge = await deps.charges.findByReference(tx.reference);
  if (!charge || charge.amountCents !== tx.amount_in_cents || charge.currency !== tx.currency) return 'ignored';

  const kind = eventKindOf(tx.status);
  const decision = decideChargeEvent(kind, charge, tx.id);
  // Un evento aprobado repetido reintenta aplicar un cobro que ya se aprobó pero no se llegó a aplicar (caída entre los dos pasos).
  const retryApply = decision === null && kind === 'approved' && charge.status === 'approved' && charge.transactionId === tx.id && charge.appliedAt === null;
  if (decision === null && !retryApply) return 'ignored';

  if (decision === 'approved' || decision === 'voided' || retryApply) {
    if (deps.confirmTransactions && !(await confirmedByGateway(deps, charge, tx.id, kind))) return 'ignored';
  }

  const now = deps.clock.now();
  if (decision !== null) {
    const changed = await deps.charges.resolve(charge.tenantId, charge.id, charge.status, decision, tx.id, now);
    // Otro evento ganó la carrera: si dejó el cobro aprobado sin aplicar, este lo aplica; si no, no hay nada que hacer.
    if (!changed) {
      const fresh = await deps.charges.findByReference(tx.reference);
      if (fresh?.status === 'approved' && fresh.appliedAt === null && kind === 'approved') await applyApproved(deps, fresh);
      return 'ignored';
    }
  }

  if (decision === 'approved' || retryApply) {
    await applyApproved(deps, { ...charge, status: 'approved', transactionId: tx.id });
  } else if (decision === 'voided' && charge.kind !== 'upgrade') {
    // La plataforma devolvió el dinero del periodo: la suscripción termina. Un cobro de subida anulado no quita el plan que ya pagó
    // el periodo (el reembolso de una diferencia pequeña lo decide quien lo hace, y el plan se corrige desde el Control Plane).
    await deps.store.revokeCharge(charge.tenantId, charge.id, now);
  }
  return 'applied';
};

const confirmedByGateway = async (deps: BillingDeps, charge: BillingCharge, transactionId: string, kind: ReturnType<typeof eventKindOf>): Promise<boolean> => {
  try {
    const remote = await deps.gateway.fetchTransaction(transactionId);
    return (
      remote !== null &&
      eventKindOf(remote.status) === kind &&
      remote.reference === charge.reference &&
      remote.amountCents === charge.amountCents &&
      remote.currency === charge.currency
    );
  } catch (error) {
    if (error instanceof UpstreamError) throw confirmationUnavailable();
    throw error;
  }
};

// ---------------------------------------------------------------------------
// Trabajos programados
// ---------------------------------------------------------------------------

/** Wompi no avisa cuando vence un enlace de cobro: el servidor cierra los pendientes vencidos. */
export const expireStaleCharges = async (deps: BillingDeps, limit = 200): Promise<{ expired: number }> => {
  const now = deps.clock.now();
  let expired = 0;
  for (const charge of await deps.charges.listExpired(now, limit)) {
    if (await deps.charges.expire(charge.tenantId, charge.id, now)) expired += 1;
  }
  return { expired };
};

/**
 * Avisa por correo la renovación a quienes ya abrieron la ventana (o vencieron dentro de la gracia): un aviso por vencimiento. Se
 * avisa antes de marcar: si el envío falla se reintenta en la siguiente corrida; el bloqueo del trabajo evita corridas simultáneas.
 */
export const sendRenewalNotices = async (deps: BillingDeps, limit = 200): Promise<{ notified: number; failed: number }> => {
  const now = deps.clock.now();
  const candidates = await deps.store.listRenewalCandidates(addDays(now, -BILLING_POLICY.graceDays), addDays(now, BILLING_POLICY.renewalWindowDays + 1), limit);
  let notified = 0;
  let failed = 0;
  for (const record of candidates) {
    const end = record.currentPeriodEnd;
    const graceEndsAt = graceEndsAtOf(record);
    if (end === null || graceEndsAt === null || !needsRenewalNotice(record, now)) continue;
    try {
      await deps.notifier.notify(record.tenantId, {
        planName: PLAN_CATALOG[record.pendingPlan === null ? record.planId : PLAN_ID_OF_TIER[record.pendingPlan]].name,
        periodEnd: end,
        lapsed: now.getTime() >= end.getTime(),
        graceEndsAt,
        panelUrl: deps.returnUrl,
      });
      if (await deps.store.markRenewalNotice(record.tenantId, end)) notified += 1;
    } catch {
      failed += 1;
    }
  }
  return { notified, failed };
};
