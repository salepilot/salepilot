import type { CpPlansStore, CpPricingStore, CpPromotionStore } from '../application/ports.js';
import { type PlanKey, type PlansConfig } from '../domain/platform.js';
import { lifecycleOf, type PaidPlanId, type PricingConfig, type PromotionRecord } from '../domain/commercial.js';

/** Forma que consume el módulo de planes (`PriceBook`); se declara aquí para no importar sus archivos internos. */
export interface PriceBookShape {
  plans: Readonly<Record<PaidPlanId, { launchPriceCopMonth: number; regularPriceCopMonth: number }>>;
  entitlements: Readonly<Record<PlanKey, { limits: Readonly<Record<string, number>>; features: Readonly<Record<string, boolean>> }>>;
  terms: { launchMonths: number; annualDiscountPercent: number };
  promotions: ReadonlyArray<{ id: string; name: string; percentOff: number; planIds: readonly PaidPlanId[]; endsAt: Date }>;
}

/** Cuánto se reutiliza una lectura de precios (un cambio del Control Plane rige en menos de este tiempo). PROPUESTA ajustable. */
const CACHE_MS = 15_000;
/** Si la lectura falla, se reintenta pronto en vez de esperar la caché completa. */
const RETRY_MS = 2_000;

interface Snapshot {
  at: number;
  config: PricingConfig;
  promotions: PromotionRecord[];
  entitlements: PlansConfig;
}

/**
 * Precios y promociones vigentes para el módulo de planes: lo que fijó el Control Plane o, si nadie lo cambió, los valores
 * por defecto del catálogo. Una caché corta evita leer la base en cada petición de `/billing/*`; si la lectura falla se usa
 * el último valor bueno (o el por defecto): nunca un precio inventado.
 */
/** Lo guardado sobre lo del catálogo, solo con las claves conocidas: una clave vieja o ajena nunca entra. */
const mergeEntitlements = (defaults: PlansConfig, stored: PlansConfig | null): PlansConfig => {
  const merged = (planId: PlanKey) => ({
    limits: Object.fromEntries(Object.entries(defaults[planId].limits).map(([key, value]) => [key, stored?.[planId].limits[key] ?? value])),
    features: Object.fromEntries(Object.entries(defaults[planId].features).map(([key, value]) => [key, stored?.[planId].features[key] ?? value])),
  });
  return { plan_free: merged('plan_free'), plan_pro: merged('plan_pro'), plan_business: merged('plan_business') };
};

export const createPriceSource = (deps: { pricing: CpPricingStore; promotions: CpPromotionStore; plans: CpPlansStore; defaults: PricingConfig; entitlementDefaults: PlansConfig }) => {
  let snapshot: Snapshot | null = null;

  const refresh = async (): Promise<Snapshot> => {
    try {
      const [stored, promotions, plans] = await Promise.all([deps.pricing.get(), deps.promotions.list(), deps.plans.get()]);
      return { at: Date.now(), config: stored ? stored.config : deps.defaults, promotions, entitlements: mergeEntitlements(deps.entitlementDefaults, plans ? plans.config : null) };
    } catch {
      return { at: Date.now() - CACHE_MS + RETRY_MS, config: snapshot?.config ?? deps.defaults, promotions: snapshot?.promotions ?? [], entitlements: snapshot?.entitlements ?? deps.entitlementDefaults };
    }
  };

  return {
    current: async (now: Date): Promise<PriceBookShape> => {
      if (snapshot === null || Date.now() - snapshot.at > CACHE_MS) {
        snapshot = await refresh();
      }
      const { config } = snapshot;
      return {
        plans: { plan_pro: config.plans.plan_pro, plan_business: config.plans.plan_business },
        entitlements: snapshot.entitlements,
        terms: { launchMonths: config.launchMonths, annualDiscountPercent: config.annualDiscountPercent },
        promotions: snapshot.promotions
          .filter((promotion) => lifecycleOf(promotion, now) === 'running')
          .map(({ id, name, percentOff, planIds, endsAt }) => ({ id, name, percentOff, planIds, endsAt })),
      };
    },
  };
};
