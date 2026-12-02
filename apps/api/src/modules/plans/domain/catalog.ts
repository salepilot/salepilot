/**
 * Catálogo de planes y mapa de entitlements: ÚNICA fuente de los valores comerciales (docs/decisiones.md §7).
 * Ningún otro archivo del servidor repite un límite, un precio o una función de plan.
 * Los valores marcados PROPUESTA siguen abiertos con negocio y se ajustan aquí.
 */
export const PLAN_IDS = ['plan_free', 'plan_pro', 'plan_business'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

/** Nombre corto del plan en `Subscription.plan`. */
export type PlanTier = 'free' | 'pro' | 'business';
export type PaidTier = 'pro' | 'business';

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
  'integrations.shipping': boolean;
  'integrations.invoicing': boolean;
  'integrations.catalog.meta': boolean;
  'integrations.catalog.google': boolean;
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
  'integrations.shipping': on,
  'integrations.invoicing': on,
  'integrations.catalog.meta': on,
  'integrations.catalog.google': on,
});

export const NO_FEATURES: Features = allFeatures(false);

const PAID_FEATURES: Features = allFeatures(true);

/** Prueba gratuita: «todas las funciones de Pro con los límites del plan Gratuito» (decisión 2026-10-29). */
export const TRIAL_FEATURES: Features = allFeatures(true);

/** Límites del plan Gratuito = los de la prueba. */
const FREE_LIMITS: Limits = {
  messages_month: 500,
  channels: 2,
  seats: 5,
  connectors: 1,
  ai_tokens: 1_000_000,
  import_rows_per_job: 1_000,
  bookings_month: 50,
  'booking.professionals': 2,
};

const PRO_LIMITS: Limits = {
  messages_month: 5_000,
  channels: 5,
  seats: 10,
  connectors: 5,
  ai_tokens: 10_000_000,
  import_rows_per_job: 50_000,
  bookings_month: 500,
  'booking.professionals': 5,
};

const BUSINESS_LIMITS: Limits = {
  messages_month: 25_000,
  channels: 20,
  seats: 20,
  connectors: 20,
  ai_tokens: 50_000_000,
  import_rows_per_job: 200_000,
  bookings_month: 3_000,
  'booking.professionals': 25,
};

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
  'integrations.shipping',
  'integrations.invoicing',
  'integrations.catalog.meta',
  'integrations.catalog.google',
];

/** PROPUESTA (ajustable): días de prueba gratuita. Decisión 2026-10-29: máximo 3, sin tarjeta, sin prórroga. */
export const TRIAL_DAYS = 3;
/** PROPUESTA (ajustable): los datos se conservan 90 días tras vencer la prueba (rango 60 a 90 de §7). */
export const TRIAL_DATA_RETENTION_DAYS = 90;
/** Meses de precio de lanzamiento, contados desde que el cliente se suscribe. */
export const LAUNCH_MONTHS = 3;
/** Descuento por pagar el año por adelantado. */
export const ANNUAL_DISCOUNT_PERCENT = 20;

/**
 * PROPUESTA (ajustable): política de cobro de las suscripciones. Se cambia aquí y en ninguna otra parte.
 * Cada periodo se paga con un enlace de la pasarela alojada (el front nunca toca datos de tarjeta), así que no hay cobro
 * automático: el servidor avisa antes de vencer y da una gracia con acceso completo antes de pasar a solo lectura.
 */
export const BILLING_POLICY = {
  /** Vigencia de un enlace de cobro de suscripción. */
  linkTtlMinutes: 60,
  /** Tras vencer el periodo sin pago, el negocio sigue con acceso completo (`past_due`) este número de días. */
  graceDays: 3,
  /** Desde cuántos días antes del vencimiento se permite renovar (y se avisa por correo). Antes, el periodo ya está pagado. */
  renewalWindowDays: 7,
  /** Cobro mínimo en pesos: una diferencia menor al subir de plan se aplica sin cobro (la pasarela no cobra montos tan bajos). */
  minChargeCop: 1_500,
} as const;

export interface PlanDefinition {
  id: PlanId;
  tier: PlanTier;
  name: string;
  /** PROPUESTA (pendiente de aprobación de negocio): precio mensual de lanzamiento, COP sin decimales. */
  launchPriceCopMonth: number;
  /** PROPUESTA: precio mensual desde el mes siguiente al lanzamiento. */
  regularPriceCopMonth: number;
  trialDays: number;
  limits: Limits;
  /** Funciones del plan contratado (la prueba usa `TRIAL_FEATURES`). */
  features: Features;
}

export const PLAN_CATALOG: Readonly<Record<PlanId, PlanDefinition>> = {
  plan_free: {
    id: 'plan_free',
    tier: 'free',
    name: 'Plan Gratuito',
    launchPriceCopMonth: 0,
    regularPriceCopMonth: 0,
    trialDays: TRIAL_DAYS,
    limits: FREE_LIMITS,
    features: TRIAL_FEATURES,
  },
  plan_pro: {
    id: 'plan_pro',
    tier: 'pro',
    name: 'Plan Pro',
    launchPriceCopMonth: 91_000,
    regularPriceCopMonth: 136_500,
    trialDays: 0,
    limits: PRO_LIMITS,
    features: PAID_FEATURES,
  },
  plan_business: {
    id: 'plan_business',
    tier: 'business',
    name: 'Plan Business',
    launchPriceCopMonth: 260_000,
    regularPriceCopMonth: 390_000,
    trialDays: 0,
    limits: BUSINESS_LIMITS,
    features: PAID_FEATURES,
  },
};

/** Condiciones comerciales que el Control Plane puede ajustar (precios aparte). */
export interface PriceTerms {
  launchMonths: number;
  annualDiscountPercent: number;
}

export const DEFAULT_TERMS: PriceTerms = { launchMonths: LAUNCH_MONTHS, annualDiscountPercent: ANNUAL_DISCOUNT_PERCENT };

export interface PaidPrice {
  launchPriceCopMonth: number;
  regularPriceCopMonth: number;
}

/** Promoción vigente (descuento sobre el precio mensual de lanzamiento), solo informativa mientras no haya pasarela. */
export interface PlanPromotion {
  id: string;
  name: string;
  percentOff: number;
  planIds: readonly PlanId[];
  endsAt: Date;
}

/**
 * Precios y condiciones VIGENTES de los planes de pago. Los valores del catálogo son los por defecto; el Control Plane los
 * cambia (colección `cp_pricing`) y `compose.ts` entrega el libro vigente a este módulo por un puerto.
 */
export interface PlanEntitlements {
  limits: Limits;
  features: Features;
}

export interface PriceBook {
  plans: Readonly<Record<'plan_pro' | 'plan_business', PaidPrice>>;
  /** Cupos y funciones VIGENTES por plan (los del catálogo mientras el Control Plane no los cambie). */
  entitlements: Readonly<Record<PlanId, PlanEntitlements>>;
  terms: PriceTerms;
  promotions: readonly PlanPromotion[];
}

export const defaultEntitlements = (): Record<PlanId, PlanEntitlements> => ({
  plan_free: { limits: { ...PLAN_CATALOG.plan_free.limits }, features: { ...PLAN_CATALOG.plan_free.features } },
  plan_pro: { limits: { ...PLAN_CATALOG.plan_pro.limits }, features: { ...PLAN_CATALOG.plan_pro.features } },
  plan_business: { limits: { ...PLAN_CATALOG.plan_business.limits }, features: { ...PLAN_CATALOG.plan_business.features } },
});

export const defaultPriceBook = (): PriceBook => ({
  plans: {
    plan_pro: { launchPriceCopMonth: PLAN_CATALOG.plan_pro.launchPriceCopMonth, regularPriceCopMonth: PLAN_CATALOG.plan_pro.regularPriceCopMonth },
    plan_business: { launchPriceCopMonth: PLAN_CATALOG.plan_business.launchPriceCopMonth, regularPriceCopMonth: PLAN_CATALOG.plan_business.regularPriceCopMonth },
  },
  entitlements: defaultEntitlements(),
  terms: DEFAULT_TERMS,
  promotions: [],
});

/** El plan con los precios del libro vigente (el gratuito no cambia). */
export const pricedPlan = (plan: PlanDefinition, book: PriceBook): PlanDefinition => {
  const entitled: PlanDefinition = { ...plan, ...book.entitlements[plan.id] };
  return plan.id === 'plan_pro' || plan.id === 'plan_business' ? { ...entitled, ...book.plans[plan.id] } : entitled;
};

/** Primer año pagado por adelantado: (lanzamiento × precio de lanzamiento + resto × precio regular) × (1 − descuento). */
export const priceCopYear = (plan: PlanDefinition, terms: PriceTerms = DEFAULT_TERMS): number =>
  Math.round(
    (terms.launchMonths * plan.launchPriceCopMonth + (12 - terms.launchMonths) * plan.regularPriceCopMonth) *
      (1 - terms.annualDiscountPercent / 100),
  );

/** Renovación a 12 meses regulares. */
export const regularPriceCopYear = (plan: PlanDefinition, terms: PriceTerms = DEFAULT_TERMS): number =>
  Math.round(12 * plan.regularPriceCopMonth * (1 - terms.annualDiscountPercent / 100));

/** La promoción vigente de mayor descuento que aplica al plan, o `null`. */
export const bestPromotion = (plan: PlanDefinition, book: PriceBook): PlanPromotion | null =>
  book.promotions.filter((promotion) => promotion.planIds.includes(plan.id)).reduce<PlanPromotion | null>((best, promotion) => (best === null || promotion.percentOff > best.percentOff ? promotion : best), null);

/** El plan de pago más barato que incluye la función; `null` si ninguno la incluye. */
export const cheapestTierWith = (feature: FeatureKey, book: PriceBook = defaultPriceBook()): PaidTier | null => {
  if (book.entitlements.plan_pro.features[feature]) {
    return 'pro';
  }
  return book.entitlements.plan_business.features[feature] ? 'business' : null;
};
