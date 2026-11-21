/**
 * Precios en COP con IVA incluido (sin decimales). Anual del primer año = (`launchMonths` × precio de lanzamiento
 * + resto × precio regular) × 0,80; la renovación anual = 12 × precio regular × 0,80.
 */
const ANNUAL_DISCOUNT_PERCENT = 20;
const LAUNCH_MONTHS = 3;
const FEATURES_ON = {
  bookings: true,
  'channels.instagram': true,
  'bot.simulator': true,
  'bot.simulator.ai': true,
  'analytics.export': true,
  'store.assistant': true,
  'assistant.citations': true,
  'payments.in_chat': true,
  'connectors.custom_webhook': true,
  'integrations.shipping': true,
  'integrations.invoicing': true,
  'integrations.catalog.meta': true,
  'integrations.catalog.google': true,
  'crm.pipeline': true,
  custom_rbac: true,
  odoo_sync: true,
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

/**
 * Suscripción inicial del mock: plan Business activo (el más alto), con todas las funciones y los
 * límites más amplios. Así se puede recorrer la app completa sin topes ni bloqueos de plan.
 */
export const billingSubscriptionFixture = {
  plan: 'business' as const,
  status: 'active' as const,
  trialEndsAt: null,
  currentPeriodEnd: new Date(Date.now() + 27 * 86400000).toISOString(),
  cancelAtPeriodEnd: false,
  billingInterval: 'month' as const,
  priceCop: 260000,
  nextPriceCop: null,
  priceChangesAt: null,
  pendingPlan: null,
  pendingChangeAt: null,
  serverTime: new Date().toISOString(),
};

export const billingEntitlementsFixture = {
  limits: { ...BUSINESS_LIMITS },
  features: { ...FEATURES_ON },
};

/** Cobros de ejemplo del plan Business: valores finales, sin desglose de impuestos. */
export const billingInvoicesFixture = {
  items: [
    { id: 'inv_20260922', issuedAt: '2026-09-22T12:00:00Z', amountCop: 260000, status: 'paid', documentUrl: null },
    { id: 'inv_20260822', issuedAt: '2026-08-22T12:00:00Z', amountCop: 260000, status: 'paid', documentUrl: null },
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

const MOCK_PAID_TIERS = ['pro', 'business'] as const;
type MockPaidTier = (typeof MOCK_PAID_TIERS)[number];
const isMockPaidTier = (plan: string): plan is MockPaidTier => MOCK_PAID_TIERS.some((tier) => tier === plan);

/**
 * Capacidades de la suscripción del mock: refleja la regla del servidor (`capabilitiesOf` en apps/api) para que
 * el front reciba del contrato, y no de su propio criterio, qué acciones ofrecer. Un plan de pago activo o en mora
 * se cancela, reactiva y cambia sin checkout; sin él se elige plan en la pasarela.
 */
export const mockSubscriptionCapabilities = (subscription: {
  plan: string;
  status: string;
  cancelAtPeriodEnd: boolean;
}): {
  canCancel: boolean;
  canReactivate: boolean;
  planChange: { mode: 'checkout' | 'in_place'; targets: { plan: MockPaidTier; effect: 'immediate' | 'period_end' }[] };
} => {
  const paying = isMockPaidTier(subscription.plan) && (subscription.status === 'active' || subscription.status === 'past_due');
  const current = MOCK_PAID_TIERS.findIndex((tier) => tier === subscription.plan);
  return {
    canCancel: paying && !subscription.cancelAtPeriodEnd,
    // La cancelación programada (también el escenario «cancelada» del mock) se puede revertir dentro del periodo.
    canReactivate: subscription.cancelAtPeriodEnd || subscription.status === 'canceled',
    planChange: paying
      ? {
          mode: 'in_place',
          targets: MOCK_PAID_TIERS.flatMap((plan, index) => (index === current ? [] : [{ plan, effect: index > current ? ('immediate' as const) : ('period_end' as const) }])),
        }
      : { mode: 'checkout', targets: MOCK_PAID_TIERS.map((plan) => ({ plan, effect: 'immediate' as const })) },
  };
};
