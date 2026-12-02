import type { CpPricingStore, CpPromotionStore } from '../application/ports.js';
import { lifecycleOf, type PaidPlanId, type PricingConfig, type PromotionRecord } from '../domain/commercial.js';

/** Forma que consume el módulo de planes (`PriceBook`); se declara aquí para no importar sus archivos internos. */
export interface PriceBookShape {
  plans: Readonly<Record<PaidPlanId, { launchPriceCopMonth: number; regularPriceCopMonth: number }>>;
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
}

/**
 * Precios y promociones vigentes para el módulo de planes: lo que fijó el Control Plane o, si nadie lo cambió, los valores
 * por defecto del catálogo. Una caché corta evita leer la base en cada petición de `/billing/*`; si la lectura falla se usa
 * el último valor bueno (o el por defecto): nunca un precio inventado.
 */
export const createPriceSource = (deps: { pricing: CpPricingStore; promotions: CpPromotionStore; defaults: PricingConfig }) => {
  let snapshot: Snapshot | null = null;

  const refresh = async (): Promise<Snapshot> => {
    try {
      const [stored, promotions] = await Promise.all([deps.pricing.get(), deps.promotions.list()]);
      return { at: Date.now(), config: stored ? stored.config : deps.defaults, promotions };
    } catch {
      return { at: Date.now() - CACHE_MS + RETRY_MS, config: snapshot?.config ?? deps.defaults, promotions: snapshot?.promotions ?? [] };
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
        terms: { launchMonths: config.launchMonths, annualDiscountPercent: config.annualDiscountPercent },
        promotions: snapshot.promotions
          .filter((promotion) => lifecycleOf(promotion, now) === 'running')
          .map(({ id, name, percentOff, planIds, endsAt }) => ({ id, name, percentOff, planIds, endsAt })),
      };
    },
  };
};
