/**
 * Catálogo de planes y mapa de entitlements (docs/decisiones.md §7). Los VALORES POR DEFECTO viven aquí; el equipo de la
 * plataforma los ajusta desde el Control Plane (`/cp/plans`) y la versión vigente se lee del almacén del catálogo
 * (`CatalogStore`). Ningún otro archivo del servidor repite un límite, un precio o una función de plan: todo el código
 * recibe un `PlanCatalog` ya resuelto. Los valores marcados PROPUESTA siguen abiertos con negocio.
 */
export const PLAN_IDS = ['plan_free', 'plan_pro', 'plan_business'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

/** Nombre corto del plan en `Subscription.plan`. */
export type PlanTier = 'free' | 'pro' | 'business';
export type PaidTier = 'pro' | 'business';
/** De menor a mayor: el orden decide si un cambio sube (rige ya) o baja (rige al final del periodo). */
export const PAID_TIERS: readonly PaidTier[] = ['pro', 'business'];

export const TIER_OF: Readonly<Record<PlanId, PlanTier>> = {
  plan_free: 'free',
  plan_pro: 'pro',
  plan_business: 'business',
};

export const PLAN_ID_OF: Readonly<Record<PlanTier, PlanId>> = {
  free: 'plan_free',
  pro: 'plan_pro',
  business: 'plan_business',
};

export const isPlanId = (value: string): value is PlanId => PLAN_IDS.some((id) => id === value);

export interface Limits {
  messages_month: number;
  channels: number;
  seats: number;
  connectors: number;
  ai_tokens: number;
  import_rows_per_job: number;
  bookings_month: number;
  'booking.professionals': number;
}

export type LimitKey = keyof Limits;

export interface Features {
  'channels.instagram': boolean;
  'bot.simulator': boolean;
  'bot.simulator.ai': boolean;
  'analytics.export': boolean;
  'store.assistant': boolean;
  'assistant.citations': boolean;
  'payments.in_chat': boolean;
  bookings: boolean;
  'bookings.recurrence': boolean;
  'bookings.waitlist': boolean;
  'bookings.deposits': boolean;
  'crm.pipeline': boolean;
  'connectors.custom_webhook': boolean;
}

export type FeatureKey = keyof Features;

const allFeatures = (on: boolean): Features => ({
  'channels.instagram': on,
  'bot.simulator': on,
  'bot.simulator.ai': on,
  'analytics.export': on,
  'store.assistant': on,
  'assistant.citations': on,
  'payments.in_chat': on,
  bookings: on,
  'bookings.recurrence': on,
  'bookings.waitlist': on,
  'bookings.deposits': on,
  'crm.pipeline': on,
  'connectors.custom_webhook': on,
});

export const NO_FEATURES: Features = allFeatures(false);

export const LIMIT_KEYS: readonly LimitKey[] = [
  'messages_month',
  'channels',
  'seats',
  'connectors',
  'ai_tokens',
  'import_rows_per_job',
  'bookings_month',
  'booking.professionals',
];

export const FEATURE_KEYS: readonly FeatureKey[] = [
  'channels.instagram',
  'bot.simulator',
  'bot.simulator.ai',
  'analytics.export',
  'store.assistant',
  'assistant.citations',
  'payments.in_chat',
  'bookings',
  'bookings.recurrence',
  'bookings.waitlist',
  'bookings.deposits',
  'crm.pipeline',
  'connectors.custom_webhook',
];

/** Parámetros comerciales de todo el catálogo (administrables desde el Control Plane). */
export interface CommercialSettings {
  /** Precio de lanzamiento = costo × este factor. PROPUESTA (ajustable): 1,30. */
  launchMultiplier: number;
  /** Desde el mes siguiente a `launchMonths`: precio de lanzamiento × este factor. PROPUESTA (ajustable): 1,50. */
  regularMultiplier: number;
  /** Meses de precio de lanzamiento, contados desde que el cliente se suscribe. */
  launchMonths: number;
  /** Descuento por pagar el año por adelantado. */
  annualDiscountPercent: number;
  /** PROPUESTA (ajustable): días de prueba gratuita. Decisión 2026-10-29: máximo 3, sin tarjeta, sin prórroga. */
  trialDays: number;
  /** PROPUESTA (ajustable): los datos se conservan 90 días tras vencer la prueba (rango 60 a 90 de §7). */
  trialDataRetentionDays: number;
}

/** Lo que se guarda por plan: el resto (precios, nombre) se deduce. */
export interface PlanConfig {
  /** Costo mensual por cliente (IA, infraestructura y soporte), COP sin decimales. Interno: el cliente nunca lo ve. */
  costCopMonth: number;
  limits: Limits;
  features: Features;
}

/** La parte editable del catálogo: es lo que el almacén guarda y lo que se valida. */
export interface CatalogConfig {
  commercial: CommercialSettings;
  plans: Record<PlanId, PlanConfig>;
}

export interface PlanDefinition {
  id: PlanId;
  tier: PlanTier;
  name: string;
  costCopMonth: number;
  /** PROPUESTA (pendiente de aprobación de negocio): precio mensual de lanzamiento, COP sin decimales. */
  launchPriceCopMonth: number;
  /** PROPUESTA: precio mensual desde el mes siguiente al lanzamiento. */
  regularPriceCopMonth: number;
  trialDays: number;
  limits: Limits;
  /** Funciones del plan contratado (la prueba usa `trialFeatures` del catálogo). */
  features: Features;
}

/** Catálogo resuelto: es lo único que consumen los guardas, la suscripción y el contrato público de planes. */
export interface PlanCatalog {
  commercial: CommercialSettings;
  plans: Readonly<Record<PlanId, PlanDefinition>>;
  /** Prueba gratuita: «todas las funciones de Pro con los límites del plan Gratuito» (decisión 2026-10-29). */
  trialFeatures: Features;
}

export const PLAN_NAMES: Readonly<Record<PlanId, string>> = {
  plan_free: 'Plan Gratuito',
  plan_pro: 'Plan Pro',
  plan_business: 'Plan Business',
};

/** Valores por defecto del catálogo (PROPUESTA ajustable); se copian en cada llamada para que nadie mute el original. */
export const defaultCatalogConfig = (): CatalogConfig => ({
  commercial: {
    launchMultiplier: 1.3,
    regularMultiplier: 1.5,
    launchMonths: 3,
    annualDiscountPercent: 20,
    trialDays: 3,
    trialDataRetentionDays: 90,
  },
  plans: {
    // Límites del plan Gratuito = los de la prueba.
    plan_free: {
      costCopMonth: 0,
      limits: {
        messages_month: 500,
        channels: 2,
        seats: 5,
        connectors: 1,
        ai_tokens: 1_000_000,
        import_rows_per_job: 1_000,
        bookings_month: 50,
        'booking.professionals': 2,
      },
      features: allFeatures(true),
    },
    plan_pro: {
      costCopMonth: 70_000,
      limits: {
        messages_month: 5_000,
        channels: 5,
        seats: 10,
        connectors: 5,
        ai_tokens: 10_000_000,
        import_rows_per_job: 50_000,
        bookings_month: 500,
        'booking.professionals': 5,
      },
      features: allFeatures(true),
    },
    plan_business: {
      costCopMonth: 200_000,
      limits: {
        messages_month: 25_000,
        channels: 20,
        seats: 20,
        connectors: 20,
        ai_tokens: 50_000_000,
        import_rows_per_job: 200_000,
        bookings_month: 3_000,
        'booking.professionals': 25,
      },
      features: allFeatures(true),
    },
  },
});

/** Precios por regla: lanzamiento = costo × `launchMultiplier`; regular = lanzamiento × `regularMultiplier`. */
export const launchPriceOf = (costCopMonth: number, commercial: CommercialSettings): number =>
  Math.round(costCopMonth * commercial.launchMultiplier);

export const regularPriceOf = (costCopMonth: number, commercial: CommercialSettings): number =>
  Math.round(launchPriceOf(costCopMonth, commercial) * commercial.regularMultiplier);

const defineFrom = (id: PlanId, config: CatalogConfig): PlanDefinition => {
  const plan = config.plans[id];
  return {
    id,
    tier: TIER_OF[id],
    name: PLAN_NAMES[id],
    costCopMonth: plan.costCopMonth,
    launchPriceCopMonth: launchPriceOf(plan.costCopMonth, config.commercial),
    regularPriceCopMonth: regularPriceOf(plan.costCopMonth, config.commercial),
    trialDays: id === 'plan_free' ? config.commercial.trialDays : 0,
    limits: { ...plan.limits },
    features: { ...plan.features },
  };
};

/** Resuelve la configuración guardada en el catálogo que usa el resto del servidor. */
export const buildCatalog = (config: CatalogConfig): PlanCatalog => ({
  commercial: { ...config.commercial },
  plans: {
    plan_free: defineFrom('plan_free', config),
    plan_pro: defineFrom('plan_pro', config),
    plan_business: defineFrom('plan_business', config),
  },
  trialFeatures: { ...config.plans.plan_pro.features },
});

export const DEFAULT_CATALOG: PlanCatalog = buildCatalog(defaultCatalogConfig());

/** Primer año pagado por adelantado: (lanzamiento × precio de lanzamiento + resto × precio regular) × (1 − descuento). */
export const priceCopYear = (plan: PlanDefinition, commercial: CommercialSettings): number =>
  Math.round(
    (commercial.launchMonths * plan.launchPriceCopMonth + (12 - commercial.launchMonths) * plan.regularPriceCopMonth) *
      (1 - commercial.annualDiscountPercent / 100),
  );

/** Renovación a 12 meses regulares. */
export const regularPriceCopYear = (plan: PlanDefinition, commercial: CommercialSettings): number =>
  Math.round(12 * plan.regularPriceCopMonth * (1 - commercial.annualDiscountPercent / 100));

/** El plan de pago más barato que incluye la función; `null` si ninguno la incluye. */
export const cheapestTierWith = (catalog: PlanCatalog, feature: FeatureKey): PaidTier | null => {
  if (catalog.plans.plan_pro.features[feature]) {
    return 'pro';
  }
  return catalog.plans.plan_business.features[feature] ? 'business' : null;
};

/** Rangos admitidos (los mismos del contrato `CpPlanUpdate`); el servidor valida aquí aunque el contrato ya lo haga. */
export const CATALOG_RANGES = {
  limit: { min: 0, max: 10_000_000_000 },
  costCopMonth: { min: 0, max: 100_000_000 },
  multiplier: { min: 1, max: 5 },
  launchMonths: { min: 0, max: 12 },
  annualDiscountPercent: { min: 0, max: 50 },
  trialDays: { min: 0, max: 30 },
  trialDataRetentionDays: { min: 30, max: 365 },
} as const;

export interface CatalogIssue {
  field: string;
  error: string;
}

const inRange = (value: number, range: { min: number; max: number }): boolean =>
  Number.isFinite(value) && value >= range.min && value <= range.max;

const hasAtMostTwoDecimals = (value: number): boolean => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

/**
 * Invariantes del catálogo completo (defensa en profundidad: el contrato ya valida forma y rangos).
 * Reglas: enteros en rango; multiplicadores de 1,00 a 5,00 con 2 decimales; el plan Gratuito no tiene costo
 * (no cobra) y las funciones de la prueba salen de Pro.
 */
export const catalogIssues = (config: CatalogConfig): CatalogIssue[] => {
  const issues: CatalogIssue[] = [];
  const { commercial } = config;
  const integerIn = (field: string, value: number, range: { min: number; max: number }): void => {
    if (!Number.isInteger(value) || !inRange(value, range)) {
      issues.push({ field, error: `Debe ser un entero entre ${range.min} y ${range.max}.` });
    }
  };
  for (const key of ['launchMultiplier', 'regularMultiplier'] as const) {
    const value = commercial[key];
    if (!inRange(value, CATALOG_RANGES.multiplier) || !hasAtMostTwoDecimals(value)) {
      issues.push({ field: `commercial.${key}`, error: 'Debe estar entre 1,00 y 5,00, con hasta 2 decimales.' });
    }
  }
  integerIn('commercial.launchMonths', commercial.launchMonths, CATALOG_RANGES.launchMonths);
  integerIn('commercial.annualDiscountPercent', commercial.annualDiscountPercent, CATALOG_RANGES.annualDiscountPercent);
  integerIn('commercial.trialDays', commercial.trialDays, CATALOG_RANGES.trialDays);
  integerIn('commercial.trialDataRetentionDays', commercial.trialDataRetentionDays, CATALOG_RANGES.trialDataRetentionDays);
  for (const id of PLAN_IDS) {
    const plan = config.plans[id];
    integerIn(`${id}.costCopMonth`, plan.costCopMonth, CATALOG_RANGES.costCopMonth);
    for (const key of LIMIT_KEYS) {
      integerIn(`${id}.limits.${key}`, plan.limits[key], CATALOG_RANGES.limit);
    }
  }
  if (config.plans.plan_free.costCopMonth !== 0) {
    issues.push({ field: 'plan_free.costCopMonth', error: 'El plan Gratuito no tiene costo ni precio.' });
  }
  return issues;
};
