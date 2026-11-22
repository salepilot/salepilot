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
  type PlanCatalog,
  type FeatureKey,
  type Features,
  type LimitKey,
  type Limits,
} from '../domain/catalog.js';
import {
  accessOf,
  trialEndsAtFrom,
  isPaid,
  toSubscriptionView,
  type Access,
  type SubscriptionRecord,
  type SubscriptionView,
} from '../domain/subscription.js';
import type { Clock, SubscriptionStore, UsageSource } from './ports.js';

export interface PlansDeps {
  store: SubscriptionStore;
  usage: UsageSource;
  clock: Clock;
  /** Catálogo vigente (administrable desde el Control Plane). */
  catalog: { current(): Promise<PlanCatalog> };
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
  const catalog = await deps.catalog.current();
  return deps.store.ensureTrial(tenantId, startedAt, trialEndsAtFrom(startedAt, catalog.commercial.trialDays));
};

export const getSubscriptionView = async (deps: PlansDeps, tenantId: string): Promise<SubscriptionView> =>
  toSubscriptionView(await loadSubscription(deps, tenantId), deps.clock.now(), await deps.catalog.current());

export interface EntitlementsView {
  features: Features;
  limits: Limits;
  usage: Record<LimitKey, number>;
  usageResetsAt: string | null;
}

export const getEntitlementsView = async (deps: PlansDeps, tenantId: string): Promise<EntitlementsView> => {
  const now = deps.clock.now();
  const access = accessOf(await loadSubscription(deps, tenantId), now, await deps.catalog.current());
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
  // Aún no hay contadores mensuales: sin ellos no existe una fecha de reinicio que prometer.
  return { features: access.features, limits: access.limits, usage, usageResetsAt: null };
};

const expiredError = (record: SubscriptionRecord, now: Date, catalog: PlanCatalog): AppError => {
  const view = toSubscriptionView(record, now, catalog);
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
  const accessFor = async (tenantId: string): Promise<{ record: SubscriptionRecord; access: Access; catalog: PlanCatalog }> => {
    const record = await loadSubscription(deps, tenantId);
    const catalog = await deps.catalog.current();
    return { record, access: accessOf(record, deps.clock.now(), catalog), catalog };
  };

  return {
    limitOf: async (tenantId, key) => (await accessFor(tenantId)).access.limits[key],

    requireWritable: async (tenantId) => {
      const { record, access, catalog } = await accessFor(tenantId);
      if (!access.writable) {
        throw expiredError(record, deps.clock.now(), catalog);
      }
    },

    requireFeature: async (tenantId, feature) => {
      const { record, access, catalog } = await accessFor(tenantId);
      if (!access.writable) {
        throw expiredError(record, deps.clock.now(), catalog);
      }
      if (!access.features[feature]) {
        throw featureNotInPlan({
          feature,
          requiredPlan: cheapestTierWith(catalog, feature),
          currentPlan: TIER_OF[access.planId],
        });
      }
    },

    requireWithinLimit: async (tenantId, key, currentUsage) => {
      const { record, access, catalog } = await accessFor(tenantId);
      if (!access.writable) {
        throw expiredError(record, deps.clock.now(), catalog);
      }
      const planLimit = access.limits[key];
      if (currentUsage >= planLimit) {
        throw planLimitReached({ metric: key, currentUsage, planLimit });
      }
    },
  };
};

/** Cancelar es idempotente: repetirlo deja la cancelación programada. */
export const cancelSubscription = async (deps: PlansDeps, tenantId: string): Promise<boolean> => {
  const record = await loadSubscription(deps, tenantId);
  if (!isPaid(record)) {
    throw noPaidSubscription();
  }
  if (!record.cancelAtPeriodEnd) {
    await deps.store.setCancelAtPeriodEnd(tenantId, true);
  }
  return true;
};

export const reactivateSubscription = async (deps: PlansDeps, tenantId: string): Promise<boolean> => {
  const record = await loadSubscription(deps, tenantId);
  if (!isPaid(record)) {
    throw noPaidSubscription();
  }
  if (record.cancelAtPeriodEnd) {
    await deps.store.setCancelAtPeriodEnd(tenantId, false);
  }
  return false;
};
