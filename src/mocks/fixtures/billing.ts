/**
 * Precios en COP con IVA incluido (sin decimales). Anual del primer año = (`launchMonths` × precio de lanzamiento
 * + resto × precio regular) × 0,80; la renovación anual = 12 × precio regular × 0,80.
 */
const ANNUAL_DISCOUNT_PERCENT = 20;
const LAUNCH_MONTHS = 3;
const FEATURES_ON = {
  'channels.instagram': true,
  'bot.simulator': true,
  'bot.simulator.ai': true,
  'analytics.export': true,
  'store.assistant': true,
  'connectors.custom_webhook': true,
};
const FREE_LIMITS = { messages_month: 500, channels: 2, seats: 5, connectors: 1, ai_tokens: 1000000, import_rows_per_job: 5000 };
const PRO_LIMITS = { messages_month: 5000, channels: 5, seats: 10, connectors: 5, ai_tokens: 10000000, import_rows_per_job: 50000 };
const BUSINESS_LIMITS = { messages_month: 25000, channels: 20, seats: 20, connectors: 20, ai_tokens: 50000000, import_rows_per_job: 200000 };
const discounted = (total: number) => (total * (100 - ANNUAL_DISCOUNT_PERCENT)) / 100;
const firstYear = (launchMonthly: number, regularMonthly: number) =>
  discounted(LAUNCH_MONTHS * launchMonthly + (12 - LAUNCH_MONTHS) * regularMonthly);
const renewalYear = (regularMonthly: number) => discounted(12 * regularMonthly);

export const billingPlansFixture = [
  {
    id: 'plan_free',
    name: 'Gratuito',
    priceCopMonth: 0,
    priceCopYear: 0,
    regularPriceCopMonth: 0,
    regularPriceCopYear: 0,
    launchMonths: 0,
    annualDiscountPercent: ANNUAL_DISCOUNT_PERCENT,
    trialDays: 3,
    features: FEATURES_ON,
    limits: FREE_LIMITS,
  },
  {
    id: 'plan_pro',
    name: 'Pro',
    priceCopMonth: 91000,
    priceCopYear: firstYear(91000, 136500),
    regularPriceCopMonth: 136500,
    regularPriceCopYear: renewalYear(136500),
    launchMonths: LAUNCH_MONTHS,
    annualDiscountPercent: ANNUAL_DISCOUNT_PERCENT,
    trialDays: 0,
    features: FEATURES_ON,
    limits: PRO_LIMITS,
  },
  {
    id: 'plan_business',
    name: 'Business',
    priceCopMonth: 260000,
    priceCopYear: firstYear(260000, 390000),
    regularPriceCopMonth: 390000,
    regularPriceCopYear: renewalYear(390000),
    launchMonths: LAUNCH_MONTHS,
    annualDiscountPercent: ANNUAL_DISCOUNT_PERCENT,
    trialDays: 0,
    features: FEATURES_ON,
    limits: BUSINESS_LIMITS,
  },
];

/** La prueba gratuita es el plan Gratuito durante 3 días: funciones completas, límites del plan Gratuito. */
export const billingSubscriptionFixture = {
  plan: 'free' as const,
  status: 'trialing' as const,
  trialEndsAt: new Date(Date.now() + 3 * 86400000).toISOString(),
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  serverTime: new Date().toISOString(),
};

export const billingEntitlementsFixture = {
  limits: { ...FREE_LIMITS },
  features: { ...FEATURES_ON },
};

/** Cobros de ejemplo: valores finales, sin desglose de impuestos (el vendedor no es responsable de IVA). */
export const billingInvoicesFixture = {
  items: [
    { id: 'inv_20260922', issuedAt: '2026-09-22T12:00:00Z', amountCop: 91000, status: 'paid', documentUrl: null },
    { id: 'inv_20260822', issuedAt: '2026-08-22T12:00:00Z', amountCop: 91000, status: 'paid', documentUrl: null },
  ],
  nextCursor: null,
};

export const billingUsageFixture = {
  items: [
    { date: '2026-10-21', metric: 'messages_month', count: 1250 },
    { date: '2026-10-21', metric: 'channels', count: 2 },
    { date: '2026-10-21', metric: 'seats', count: 3 },
    { date: '2026-10-21', metric: 'connectors', count: 1 },
    { date: '2026-10-21', metric: 'ai_tokens', count: 4500000 },
  ],
  nextCursor: null,
};
