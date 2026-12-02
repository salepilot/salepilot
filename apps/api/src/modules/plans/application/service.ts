import {
  featureNotInPlan,
  noPaidSubscription,
  planLimitReached,
  trialExpired,
  type AppError,
} from '../../../shared/errors.js';
import {
  TIER_OF,
  cheapestTierWith,
  type FeatureKey,
  type Features,
  type LimitKey,
  type Limits,
} from '../domain/catalog.js';
import {
  accessOf,
  effectiveStatus,
  isPaid,
  toSubscriptionView,
  type Access,
  type SubscriptionRecord,
  type SubscriptionView,
} from '../domain/subscription.js';
import { aiNextResetOf } from '../domain/aiPeriod.js';
import type { Clock, PriceSource, SubscriptionStore, UsageSource } from './ports.js';

export interface PlansDeps {
  store: SubscriptionStore;
  usage: UsageSource;
  prices: PriceSource;
  clock: Clock;
}

/**
 * La suscripción del negocio. Si no existe (negocio creado antes de B7) se crea la prueba desde la fecha
 * de alta del negocio: el reloj de la prueba no se reinicia al primer acceso.
 */
export const loadSubscription = async (deps: PlansDeps, tenantId: string): Promise<SubscriptionRecord> => {
  const existing = await deps.store.find(tenantId);
  if (existing) {
    return existing;
  }
  const startedAt = (await deps.store.tenantCreatedAt(tenantId)) ?? deps.clock.now();
  return deps.store.ensureTrial(tenantId, startedAt);
};

export const getSubscriptionView = async (deps: PlansDeps, tenantId: string): Promise<SubscriptionView> => {
  const now = deps.clock.now();
  return toSubscriptionView(await loadSubscription(deps, tenantId), now, await deps.prices.current(now));
};

export interface EntitlementsView {
  features: Features;
  limits: Limits;
  usage: Record<LimitKey, number>;
  usageResetsAt: string | null;
}

export const getEntitlementsView = async (deps: PlansDeps, tenantId: string): Promise<EntitlementsView> => {
  const now = deps.clock.now();
  const access = accessOf(await loadSubscription(deps, tenantId), now, await deps.prices.current(now));
  const measured = await deps.usage.current(tenantId, now);
  const usage: Record<LimitKey, number> = {
    messages_month: measured['messages_month'] ?? 0,
    channels: measured['channels'] ?? 0,
    seats: measured['seats'] ?? 0,
    connectors: measured['connectors'] ?? 0,
    ai_tokens: measured['ai_tokens'] ?? 0,
    import_rows_per_job: measured['import_rows_per_job'] ?? 0,
    bookings_month: measured['bookings_month'] ?? 0,
    'booking.professionals': measured['booking.professionals'] ?? 0,
  };
  // El único contador mensual que se mide es ai_tokens (B16): se reinicia el día 1 a las 00:00 de Bogotá.
  return { features: access.features, limits: access.limits, usage, usageResetsAt: aiNextResetOf(now).toISOString() };
};

const expiredError = (record: SubscriptionRecord, now: Date): AppError => {
  const view = toSubscriptionView(record, now);
  return trialExpired({
    trialEndedAt: view.trialEndsAt,
    gracePeriodEndsAt: view.gracePeriodEndsAt,
    dataRetentionEndsAt: view.dataRetentionEndsAt,
  });
};

/**
 * Guardas de acceso que usarán los demás módulos (canales, bot, reservas…). El servidor decide: el 402 con
 * código es la respuesta; ocultar o bloquear en la interfaz es solo experiencia.
 */
export interface EntitlementGuards {
  /** Cupo del plan para una métrica. No bloquea: lo usa quien ya sabe aplicar su propio límite (equipo). */
  limitOf(tenantId: string, key: LimitKey): Promise<number>;
  /** 402 `trial_expired` si la prueba terminó o la suscripción se canceló (solo lectura). */
  requireWritable(tenantId: string): Promise<void>;
  /** 402 `feature_not_in_plan`; si la causa es la prueba vencida, 402 `trial_expired`. */
  requireFeature(tenantId: string, feature: FeatureKey): Promise<void>;
  /** 402 `plan_limit_reached` cuando `currentUsage` ya alcanzó el cupo; antes exige poder escribir. */
  requireWithinLimit(tenantId: string, key: LimitKey, currentUsage: number): Promise<void>;
}

export const createEntitlementGuards = (deps: PlansDeps): EntitlementGuards => {
  const accessFor = async (tenantId: string): Promise<{ record: SubscriptionRecord; access: Access }> => {
    const record = await loadSubscription(deps, tenantId);
    const now = deps.clock.now();
    return { record, access: accessOf(record, now, await deps.prices.current(now)) };
  };

  return {
    limitOf: async (tenantId, key) => (await accessFor(tenantId)).access.limits[key],

    requireWritable: async (tenantId) => {
      const { record, access } = await accessFor(tenantId);
      if (!access.writable) {
        throw expiredError(record, deps.clock.now());
      }
    },

    requireFeature: async (tenantId, feature) => {
      const { record, access } = await accessFor(tenantId);
      if (!access.writable) {
        throw expiredError(record, deps.clock.now());
      }
      if (!access.features[feature]) {
        throw featureNotInPlan({
          feature,
          requiredPlan: cheapestTierWith(feature, await deps.prices.current(deps.clock.now())),
          currentPlan: TIER_OF[access.planId],
        });
      }
    },

    requireWithinLimit: async (tenantId, key, currentUsage) => {
      const { record, access } = await accessFor(tenantId);
      if (!access.writable) {
        throw expiredError(record, deps.clock.now());
      }
      const planLimit = access.limits[key];
      if (currentUsage >= planLimit) {
        throw planLimitReached({ metric: key, currentUsage, planLimit });
      }
    },
  };
};

/** Una suscripción de pago ya terminada por el reloj del servidor (sin pago tras la gracia) no se cancela ni se reactiva: se vuelve a contratar. */
const isCancellable = (record: SubscriptionRecord, now: Date): boolean => isPaid(record) && effectiveStatus(record, now) !== 'canceled';

/** Cancelar es idempotente: repetirlo deja la cancelación programada. */
export const cancelSubscription = async (deps: PlansDeps, tenantId: string): Promise<boolean> => {
  const record = await loadSubscription(deps, tenantId);
  if (!isCancellable(record, deps.clock.now())) {
    throw noPaidSubscription();
  }
  if (!record.cancelAtPeriodEnd) {
    await deps.store.setCancelAtPeriodEnd(tenantId, true);
  }
  return true;
};

export const reactivateSubscription = async (deps: PlansDeps, tenantId: string): Promise<boolean> => {
  const record = await loadSubscription(deps, tenantId);
  if (!isCancellable(record, deps.clock.now())) {
    throw noPaidSubscription();
  }
  if (record.cancelAtPeriodEnd) {
    await deps.store.setCancelAtPeriodEnd(tenantId, false);
  }
  return false;
};
