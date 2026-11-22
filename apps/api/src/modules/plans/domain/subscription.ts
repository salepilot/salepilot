import {
  NO_FEATURES,
  TIER_OF,
  priceCopYear,
  regularPriceCopYear,
  type Features,
  type Limits,
  type PlanCatalog,
  type PaidTier,
  PAID_TIERS,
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
}

export const trialEndsAtFrom = (startedAt: Date, trialDays: number): Date => new Date(startedAt.getTime() + trialDays * DAY_MS);

/** La prueba vence por el reloj del servidor, no por un job: el estado nunca depende del cliente. */
export const effectiveStatus = (record: SubscriptionRecord, now: Date): SubscriptionStatus =>
  record.status === 'trialing' && record.trialEndsAt !== null && record.trialEndsAt.getTime() <= now.getTime()
    ? 'trial_expired'
    : record.status;

export interface Access {
  status: SubscriptionStatus;
  planId: PlanId;
  limits: Limits;
  features: Features;
  /** Puede escribir; con la prueba vencida o la suscripción cancelada solo se lee. */
  writable: boolean;
}

export const accessOf = (record: SubscriptionRecord, now: Date, catalog: PlanCatalog): Access => {
  const status = effectiveStatus(record, now);
  const plan = catalog.plans[record.planId];
  switch (status) {
    case 'trialing':
      return { status, planId: record.planId, limits: plan.limits, features: catalog.trialFeatures, writable: true };
    case 'active':
    case 'past_due':
      return { status, planId: record.planId, limits: plan.limits, features: plan.features, writable: true };
    case 'trial_expired':
    case 'canceled':
      return {
        status,
        planId: record.planId,
        limits: catalog.plans.plan_free.limits,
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
  capabilities: SubscriptionCapabilities;
  serverTime: string;
}

export type PlanChangeEffect = 'immediate' | 'period_end';

/**
 * Qué puede hacer el negocio con su suscripción hoy. Ningún cliente lo deduce del nombre del plan, del estado ni
 * del reloj: el servidor lo decide aquí y vuelve a validar al ejecutar la acción.
 */
export interface SubscriptionCapabilities {
  canCancel: boolean;
  canReactivate: boolean;
  planChange: {
    /** `checkout`: sin plan de pago vigente, se paga en la pasarela. `in_place`: ya paga, el cambio no pasa por un checkout. */
    mode: 'checkout' | 'in_place';
    targets: { plan: PaidTier; effect: PlanChangeEffect }[];
  };
}

interface PriceView {
  priceCop: number | null;
  nextPriceCop: number | null;
  priceChangesAt: string | null;
}

/** Lo que paga hoy y lo que pasará a pagar, calculado en el servidor; el cliente debe ver el aumento pactado. */
const priceOf = (record: SubscriptionRecord, now: Date, catalog: PlanCatalog): PriceView => {
  const none: PriceView = { priceCop: null, nextPriceCop: null, priceChangesAt: null };
  const paid = record.status === 'active' || record.status === 'past_due';
  if (!paid || record.billingInterval === null || record.subscribedAt === null) {
    return none;
  }
  const plan = catalog.plans[record.planId];
  const { commercial } = catalog;
  if (record.billingInterval === 'month') {
    const launchEnds = addMonths(record.subscribedAt, commercial.launchMonths);
    return now.getTime() < launchEnds.getTime()
      ? { priceCop: plan.launchPriceCopMonth, nextPriceCop: plan.regularPriceCopMonth, priceChangesAt: launchEnds.toISOString() }
      : { priceCop: plan.regularPriceCopMonth, nextPriceCop: null, priceChangesAt: null };
  }
  const firstYearEnds = addMonths(record.subscribedAt, 12);
  return now.getTime() < firstYearEnds.getTime()
    ? { priceCop: priceCopYear(plan, commercial), nextPriceCop: regularPriceCopYear(plan, commercial), priceChangesAt: firstYearEnds.toISOString() }
    : { priceCop: regularPriceCopYear(plan, commercial), nextPriceCop: null, priceChangesAt: null };
};

/** Una suscripción de pago vigente es la única que se puede cancelar, reactivar o cambiar sin checkout. */
export const isPaid = (record: SubscriptionRecord): boolean =>
  (record.status === 'active' || record.status === 'past_due') && record.billingInterval !== null;

export const capabilitiesOf = (record: SubscriptionRecord): SubscriptionCapabilities => {
  if (!isPaid(record)) {
    return {
      canCancel: false,
      canReactivate: false,
      planChange: { mode: 'checkout', targets: PAID_TIERS.map((plan) => ({ plan, effect: 'immediate' })) },
    };
  }
  const current = TIER_OF[record.planId];
  const rank = (tier: PlanTier): number => (tier === 'free' ? 0 : PAID_TIERS.indexOf(tier) + 1);
  return {
    canCancel: !record.cancelAtPeriodEnd,
    canReactivate: record.cancelAtPeriodEnd,
    planChange: {
      mode: 'in_place',
      targets: PAID_TIERS.filter((plan) => plan !== current).map((plan) => ({
        plan,
        effect: rank(plan) > rank(current) ? 'immediate' : 'period_end',
      })),
    },
  };
};

export const toSubscriptionView = (record: SubscriptionRecord, now: Date, catalog: PlanCatalog): SubscriptionView => {
  const status = effectiveStatus(record, now);
  const retentionEnds =
    status === 'trial_expired' && record.trialEndsAt
      ? new Date(record.trialEndsAt.getTime() + catalog.commercial.trialDataRetentionDays * DAY_MS)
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
    ...priceOf(record, now, catalog),
    pendingPlan: record.pendingPlan,
    pendingChangeAt: iso(record.pendingChangeAt),
    capabilities: capabilitiesOf(record),
    serverTime: now.toISOString(),
  };
};

