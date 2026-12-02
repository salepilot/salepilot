import {
  LIMIT_KEYS,
  NO_FEATURES,
  PLAN_CATALOG,
  defaultPriceBook,
  pricedPlan,
  type PriceBook,
  TIER_OF,
  TRIAL_DATA_RETENTION_DAYS,
  TRIAL_DAYS,
  priceCopYear,
  regularPriceCopYear,
  type Features,
  type Limits,
  type PaidTier,
  type PlanId,
  type PlanTier,
} from './catalog.js';

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'trial_expired';
export type BillingInterval = 'month' | 'year';

const DAY_MS = 86_400_000;

/**
 * Suscripción de un negocio. El servidor es la fuente de verdad: el estado de pago lo escribirá el webhook
 * de la pasarela (fuera de B7); el vencimiento de la prueba se deduce del reloj del servidor al leer.
 */
export interface SubscriptionRecord {
  id: string;
  tenantId: string;
  planId: PlanId;
  status: SubscriptionStatus;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  billingInterval: BillingInterval | null;
  /** Desde cuándo paga el plan actual; de aquí salen los meses de lanzamiento. */
  subscribedAt: Date | null;
  pendingPlan: PaidTier | null;
  pendingChangeAt: Date | null;
  createdAt: Date;
  /** Plan asignado a mano desde el Control Plane (sin cobro): al vencer el periodo vuelve a solo lectura. */
  manual: boolean;
  /** Veces que soporte extendió la prueba. */
  trialExtensions: number;
  /** Suma de los cupos extra vigentes por límite (la pone el almacén al leer). */
  limitBonus: Partial<Limits>;
}

export const trialEndsAtFrom = (startedAt: Date): Date => new Date(startedAt.getTime() + TRIAL_DAYS * DAY_MS);

/** La prueba vence por el reloj del servidor, no por un job: el estado nunca depende del cliente. */
export const effectiveStatus = (record: SubscriptionRecord, now: Date): SubscriptionStatus => {
  if (record.status === 'trialing' && record.trialEndsAt !== null && record.trialEndsAt.getTime() <= now.getTime()) {
    return 'trial_expired';
  }
  // Un plan asignado a mano termina por el reloj del servidor, sin depender de un trabajo programado.
  if (record.manual && record.status === 'active' && record.currentPeriodEnd !== null && record.currentPeriodEnd.getTime() <= now.getTime()) {
    return 'canceled';
  }
  return record.status;
};

/** Límites del plan más los cupos extra vigentes. */
const withBonus = (limits: Limits, bonus: Partial<Limits>): Limits => {
  const result: Limits = { ...limits };
  for (const key of LIMIT_KEYS) {
    result[key] = limits[key] + (bonus[key] ?? 0);
  }
  return result;
};

export interface Access {
  status: SubscriptionStatus;
  planId: PlanId;
  limits: Limits;
  features: Features;
  /** Puede escribir; con la prueba vencida o la suscripción cancelada solo se lee. */
  writable: boolean;
}

export const accessOf = (record: SubscriptionRecord, now: Date, book: PriceBook = defaultPriceBook()): Access => {
  const status = effectiveStatus(record, now);
  const plan = book.entitlements[record.planId];
  switch (status) {
    case 'trialing':
      return { status, planId: record.planId, limits: withBonus(plan.limits, record.limitBonus), features: plan.features, writable: true };
    case 'active':
    case 'past_due':
      return { status, planId: record.planId, limits: withBonus(plan.limits, record.limitBonus), features: plan.features, writable: true };
    case 'trial_expired':
    case 'canceled':
      return {
        status,
        planId: record.planId,
        limits: book.entitlements.plan_free.limits,
        features: NO_FEATURES,
        writable: false,
      };
  }
};

const addMonths = (from: Date, months: number): Date => {
  const result = new Date(from.getTime());
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
};

const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);

export interface SubscriptionView {
  plan: PlanTier;
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  gracePeriodEndsAt: string | null;
  dataRetentionEndsAt: string | null;
  billingInterval: BillingInterval | null;
  priceCop: number | null;
  nextPriceCop: number | null;
  priceChangesAt: string | null;
  pendingPlan: PaidTier | null;
  pendingChangeAt: string | null;
  serverTime: string;
}

interface PriceView {
  priceCop: number | null;
  nextPriceCop: number | null;
  priceChangesAt: string | null;
}

/** Lo que paga hoy y lo que pasará a pagar, calculado en el servidor; el cliente debe ver el aumento pactado. */
const priceOf = (record: SubscriptionRecord, now: Date, book: PriceBook): PriceView => {
  const none: PriceView = { priceCop: null, nextPriceCop: null, priceChangesAt: null };
  const paid = record.status === 'active' || record.status === 'past_due';
  if (!paid || record.billingInterval === null || record.subscribedAt === null) {
    return none;
  }
  const plan = pricedPlan(PLAN_CATALOG[record.planId], book);
  const { terms } = book;
  if (record.billingInterval === 'month') {
    const launchEnds = addMonths(record.subscribedAt, terms.launchMonths);
    return now.getTime() < launchEnds.getTime()
      ? { priceCop: plan.launchPriceCopMonth, nextPriceCop: plan.regularPriceCopMonth, priceChangesAt: launchEnds.toISOString() }
      : { priceCop: plan.regularPriceCopMonth, nextPriceCop: null, priceChangesAt: null };
  }
  const firstYearEnds = addMonths(record.subscribedAt, 12);
  return now.getTime() < firstYearEnds.getTime()
    ? { priceCop: priceCopYear(plan, terms), nextPriceCop: regularPriceCopYear(plan, terms), priceChangesAt: firstYearEnds.toISOString() }
    : { priceCop: regularPriceCopYear(plan, terms), nextPriceCop: null, priceChangesAt: null };
};

export const toSubscriptionView = (record: SubscriptionRecord, now: Date, book: PriceBook = defaultPriceBook()): SubscriptionView => {
  const status = effectiveStatus(record, now);
  const retentionEnds =
    status === 'trial_expired' && record.trialEndsAt
      ? new Date(record.trialEndsAt.getTime() + TRIAL_DATA_RETENTION_DAYS * DAY_MS)
      : null;
  return {
    plan: TIER_OF[record.planId],
    status,
    trialEndsAt: iso(record.trialEndsAt),
    currentPeriodEnd: iso(record.currentPeriodEnd),
    cancelAtPeriodEnd: record.cancelAtPeriodEnd,
    gracePeriodEndsAt: null,
    dataRetentionEndsAt: iso(retentionEnds),
    billingInterval: record.billingInterval,
    ...priceOf(record, now, book),
    pendingPlan: record.pendingPlan,
    pendingChangeAt: iso(record.pendingChangeAt),
    serverTime: now.toISOString(),
  };
};

/** Una suscripción de pago vigente es la única que se puede cancelar o reactivar. */
export const isPaid = (record: SubscriptionRecord): boolean =>
  (record.status === 'active' || record.status === 'past_due') && record.billingInterval !== null;
