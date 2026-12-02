import type { RateLimitRule } from '../../../shared/rateLimit/rateLimiter.js';
import type { EventKind } from '../../../shared/wompi/signing.js';
import {
  BILLING_POLICY,
  PLAN_CATALOG,
  bestPromotion,
  priceCopYear,
  pricedPlan,
  regularPriceCopYear,
  type PlanDefinition,
  type PlanId,
  type PriceBook,
  type PriceTerms,
} from './catalog.js';
import { DAY_MS, addDays, addMonths, periodEndFrom, periodStartOf } from './periods.js';
import type { BillingInterval, SubscriptionRecord, SubscriptionStatus } from './subscription.js';

/** Tope de eventos del webhook de suscripciones por IP (aparte del de pagos de las tiendas). */
export const BILLING_WEBHOOK_RATE_LIMIT: RateLimitRule = { scope: 'billing-webhook', limit: 300, windowSeconds: 60 };

/** Plan de pago: el único que se cobra. */
export type PaidPlanId = Exclude<PlanId, 'plan_free'>;

export const isPaidPlanId = (planId: PlanId): planId is PaidPlanId => planId !== 'plan_free';

/**
 * Qué paga una persona en un cobro:
 * - `subscribe`: primer periodo de pago (desde la prueba, el plan gratuito o una suscripción terminada).
 * - `renewal`: el periodo siguiente de quien ya paga (en la ventana previa al vencimiento o con el periodo vencido).
 * - `upgrade`: la diferencia del periodo en curso al pasar a un plan más alto.
 */
export type ChargeKind = 'subscribe' | 'renewal' | 'upgrade';

export type ChargeStatus = 'pending' | 'approved' | 'declined' | 'voided' | 'error' | 'expired';

/**
 * Un cobro de suscripción: una referencia única en la pasarela y la dirección de pago que se le dio a la persona. Es también el
 * historial de cobros del negocio (`/billing/invoices`). Dinero en centavos de COP, como `amount_in_cents` de Wompi.
 */
export interface BillingCharge {
  id: string;
  tenantId: string;
  kind: ChargeKind;
  planId: PaidPlanId;
  interval: BillingInterval;
  amountCents: number;
  currency: 'COP';
  reference: string;
  url: string;
  status: ChargeStatus;
  transactionId: string | null;
  /** Clave de idempotencia del intento; única por negocio. */
  idempotencyKey: string;
  /** Huella de lo pedido (tipo, plan, periodo y monto): detecta una clave reutilizada con otros datos. */
  fingerprint: string;
  expiresAt: Date;
  createdAt: Date;
  resolvedAt: Date | null;
  /** Cuándo se aplicó a la suscripción; `null` mientras no se haya aplicado (un evento repetido lo reintenta). */
  appliedAt: Date | null;
}

export const fingerprintOf = (input: { kind: ChargeKind; planId: PaidPlanId; interval: BillingInterval; amountCents: number }): string =>
  `${input.kind}:${input.planId}:${input.interval}:${input.amountCents}`;

// ---------------------------------------------------------------------------
// Estado derivado del reloj del servidor
// ---------------------------------------------------------------------------

const isGatewayPaid = (record: SubscriptionRecord): boolean =>
  !record.manual && (record.status === 'active' || record.status === 'past_due') && record.billingInterval !== null && record.currentPeriodEnd !== null;

/** Fin de la gracia de una suscripción cobrada por la pasarela; `null` si no aplica. */
export const graceEndsAtOf = (record: SubscriptionRecord): Date | null =>
  isGatewayPaid(record) && record.currentPeriodEnd !== null ? addDays(record.currentPeriodEnd, BILLING_POLICY.graceDays) : null;

/**
 * Estado de una suscripción de pago cobrada por la pasarela según el reloj del servidor (nunca el del cliente ni un trabajo): vence
 * el periodo → `past_due` (acceso completo, gracia) → `canceled` (solo lectura). Con la cancelación programada, al vencer termina.
 * `null` si no es una suscripción de pago cobrada por la pasarela o el periodo sigue vigente.
 */
export const lapsedStatusOf = (record: SubscriptionRecord, now: Date): SubscriptionStatus | null => {
  const end = record.currentPeriodEnd;
  if (!isGatewayPaid(record) || end === null || now.getTime() < end.getTime()) return null;
  if (record.cancelAtPeriodEnd) return 'canceled';
  return now.getTime() < addDays(end, BILLING_POLICY.graceDays).getTime() ? 'past_due' : 'canceled';
};

/** Desde cuándo se puede renovar sin que el periodo se desperdicie. */
export const renewalOpensAtOf = (end: Date): Date => addDays(end, -BILLING_POLICY.renewalWindowDays);

/**
 * Qué cobro corresponde a quien pide pagar su plan: renovar, si ya paga y toca (ventana o vencido); contratar, si no paga o su plan
 * lo asignó soporte; `null` si ya paga y el periodo vigente está pagado (aún no toca renovar).
 */
export const chargeKindFor = (record: SubscriptionRecord, status: SubscriptionStatus, now: Date): 'subscribe' | 'renewal' | null => {
  const paying = !record.manual && (status === 'active' || status === 'past_due') && record.currentPeriodEnd !== null && record.billingInterval !== null;
  if (!paying || record.currentPeriodEnd === null) return 'subscribe';
  return now.getTime() >= renewalOpensAtOf(record.currentPeriodEnd).getTime() ? 'renewal' : null;
};

// ---------------------------------------------------------------------------
// Precios
// ---------------------------------------------------------------------------

export interface PeriodPrice {
  priceCop: number;
  /** Lo que pasará a pagar cuando acabe el precio de lanzamiento; `null` si ya paga el regular. */
  nextPriceCop: number | null;
  priceChangesAt: Date | null;
}

/**
 * Precio de UN periodo que empieza en `at`. El precio de lanzamiento dura `launchMonths` meses (mensual) o el primer año (anual)
 * desde `subscribedAt`; sin suscripción previa cuenta desde `at`.
 */
export const periodPrice = (plan: PlanDefinition, interval: BillingInterval, subscribedAt: Date | null, at: Date, terms: PriceTerms): PeriodPrice => {
  const since = subscribedAt ?? at;
  if (interval === 'month') {
    const launchEnds = addMonths(since, terms.launchMonths);
    return at.getTime() < launchEnds.getTime()
      ? { priceCop: plan.launchPriceCopMonth, nextPriceCop: plan.regularPriceCopMonth, priceChangesAt: launchEnds }
      : { priceCop: plan.regularPriceCopMonth, nextPriceCop: null, priceChangesAt: null };
  }
  const firstYearEnds = addMonths(since, 12);
  return at.getTime() < firstYearEnds.getTime()
    ? { priceCop: priceCopYear(plan, terms), nextPriceCop: regularPriceCopYear(plan, terms), priceChangesAt: firstYearEnds }
    : { priceCop: regularPriceCopYear(plan, terms), nextPriceCop: null, priceChangesAt: null };
};

const pricedOf = (planId: PaidPlanId, book: PriceBook): PlanDefinition => pricedPlan(PLAN_CATALOG[planId], book);

/** Qué se cobra y desde cuándo rige el periodo que se paga. */
export interface ChargeQuote {
  kind: ChargeKind;
  planId: PaidPlanId;
  interval: BillingInterval;
  amountCop: number;
}

/**
 * Primer periodo de pago. La promoción vigente solo aplica al primer cobro de quien nunca pagó (sin `subscribedAt`) y al periodo
 * mensual: la ve en la tarjeta del plan (`promotion.priceCopMonth`) y es la que paga. El precio de lanzamiento se cuenta desde
 * la primera suscripción: cancelar y volver no lo reinicia.
 */
export const quoteSubscribe = (record: SubscriptionRecord, planId: PaidPlanId, interval: BillingInterval, now: Date, book: PriceBook): ChargeQuote => {
  const plan = pricedOf(planId, book);
  const base = periodPrice(plan, interval, record.subscribedAt, now, book.terms).priceCop;
  const promotion = record.subscribedAt === null && interval === 'month' ? bestPromotion(plan, book) : null;
  const amountCop = promotion ? Math.round(plan.launchPriceCopMonth * (1 - promotion.percentOff / 100)) : base;
  return { kind: 'subscribe', planId, interval, amountCop };
};

/** Desde cuándo corre el periodo que se paga: al renovar a tiempo, desde el fin del vigente; si no, desde ahora. */
export const nextPeriodStart = (record: SubscriptionRecord, kind: 'subscribe' | 'renewal', now: Date): Date =>
  kind === 'renewal' && !record.manual && record.currentPeriodEnd !== null && record.currentPeriodEnd.getTime() > now.getTime() ? record.currentPeriodEnd : now;

/** Periodo siguiente de quien ya paga. Con un cambio programado (`pendingPlan`) se renueva el plan de destino. */
export const quoteRenewal = (record: SubscriptionRecord, planId: PaidPlanId, interval: BillingInterval, now: Date, book: PriceBook): ChargeQuote => {
  const start = nextPeriodStart(record, 'renewal', now);
  const amountCop = periodPrice(pricedOf(planId, book), interval, record.subscribedAt ?? now, start, book.terms).priceCop;
  return { kind: 'renewal', planId, interval, amountCop };
};

/**
 * Diferencia por pasar a un plan más alto a mitad de periodo: (precio del plan nuevo − precio del actual, ambos al inicio del
 * periodo) × la fracción del periodo que falta. Redondeada al peso; `0` si el periodo ya terminó.
 */
export const quoteUpgrade = (record: SubscriptionRecord, planId: PaidPlanId, now: Date, book: PriceBook): ChargeQuote | null => {
  const end = record.currentPeriodEnd;
  const interval = record.billingInterval;
  if (end === null || interval === null || !isPaidPlanId(record.planId)) return null;
  const start = periodStartOf(end, interval);
  const subscribedAt = record.subscribedAt ?? start;
  const before = periodPrice(pricedOf(record.planId, book), interval, subscribedAt, start, book.terms).priceCop;
  const after = periodPrice(pricedOf(planId, book), interval, subscribedAt, start, book.terms).priceCop;
  const span = end.getTime() - start.getTime();
  const remaining = span <= 0 ? 0 : Math.min(1, Math.max(0, (end.getTime() - now.getTime()) / span));
  return { kind: 'upgrade', planId, interval, amountCop: Math.round(Math.max(0, after - before) * remaining) };
};

// ---------------------------------------------------------------------------
// Aplicar un cobro aprobado
// ---------------------------------------------------------------------------

/** Lo que un cobro aprobado fija en la suscripción. */
export interface PaidPeriod {
  planId: PaidPlanId;
  billingInterval: BillingInterval;
  subscribedAt: Date;
  currentPeriodEnd: Date;
}

/** Periodo resultante de aplicar un cobro aprobado a la suscripción tal como está ahora. */
export const periodAfterCharge = (record: SubscriptionRecord, charge: Pick<BillingCharge, 'kind' | 'planId' | 'interval'>, now: Date): PaidPeriod => {
  if (charge.kind === 'upgrade' && record.billingInterval !== null && record.currentPeriodEnd !== null) {
    // Cambia el plan y conserva el periodo en curso.
    return { planId: charge.planId, billingInterval: record.billingInterval, subscribedAt: record.subscribedAt ?? now, currentPeriodEnd: record.currentPeriodEnd };
  }
  const start = nextPeriodStart(record, charge.kind === 'renewal' ? 'renewal' : 'subscribe', now);
  return { planId: charge.planId, billingInterval: charge.interval, subscribedAt: record.subscribedAt ?? now, currentPeriodEnd: periodEndFrom(start, charge.interval) };
};

/**
 * Qué hace un evento de la pasarela con un cobro. Lo ya aprobado no lo desaprueba un rechazo tardío y solo se revierte con la
 * anulación de la misma transacción; una segunda transacción aprobada de la misma referencia no cambia nada. `null` si no cambia.
 */
export const decideChargeEvent = (
  kind: EventKind,
  charge: Pick<BillingCharge, 'status' | 'transactionId'>,
  transactionId: string,
): ChargeStatus | null => {
  switch (kind) {
    case 'approved':
      return charge.status === 'approved' || charge.status === 'voided' ? null : 'approved';
    case 'declined':
    case 'error':
      return charge.status === 'approved' || charge.status === 'voided' ? null : kind;
    case 'voided':
      if (charge.status === 'approved') return charge.transactionId === transactionId ? 'voided' : null;
      return charge.status === 'voided' ? null : 'voided';
    default:
      return null;
  }
};

// ---------------------------------------------------------------------------
// Avisos de renovación
// ---------------------------------------------------------------------------

/**
 * Toca avisar de la renovación: paga por la pasarela, no canceló, ya abrió la ventana (o venció dentro de la gracia) y aún no se
 * avisó de ESTE vencimiento. Un aviso por periodo.
 */
export const needsRenewalNotice = (record: SubscriptionRecord, now: Date): boolean => {
  const end = record.currentPeriodEnd;
  if (!isGatewayPaid(record) || end === null || record.cancelAtPeriodEnd) return false;
  if (record.renewalNoticeFor !== null && record.renewalNoticeFor.getTime() === end.getTime()) return false;
  const graceEnds = addDays(end, BILLING_POLICY.graceDays).getTime();
  return now.getTime() >= renewalOpensAtOf(end).getTime() && now.getTime() < graceEnds;
};

/** Días enteros que faltan para `end` (negativo si ya venció). */
export const daysUntil = (end: Date, now: Date): number => Math.ceil((end.getTime() - now.getTime()) / DAY_MS);
