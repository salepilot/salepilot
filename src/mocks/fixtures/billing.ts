/** Precios en COP (sin decimales). Anual = 12 × mensual × 0,80; el cambio de precio rige tras `launchMonths`. */
const ANNUAL_DISCOUNT_PERCENT = 20;
const FEATURES_ON = {
  'channels.instagram': true,
  'bot.simulator': true,
  'bot.simulator.ai': true,
  'analytics.export': true,
  'store.assistant': true,
};
const FEATURES_OFF = {
  'channels.instagram': false,
  'bot.simulator': false,
  'bot.simulator.ai': false,
  'analytics.export': false,
  'store.assistant': false,
};
const FREE_LIMITS = { messages_month: 500, channels: 1, seats: 1, connectors: 1, ai_tokens: 1000000 };
const PRO_LIMITS = { messages_month: 5000, channels: 5, seats: 5, connectors: 5, ai_tokens: 10000000 };
const BUSINESS_LIMITS = { messages_month: 25000, channels: 20, seats: 20, connectors: 20, ai_tokens: 50000000 };
const yearly = (monthly: number) => (monthly * 12 * (100 - ANNUAL_DISCOUNT_PERCENT)) / 100;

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
    features: FEATURES_OFF,
    limits: FREE_LIMITS,
  },
  {
    id: 'plan_pro',
    name: 'Pro',
    priceCopMonth: 91000,
    priceCopYear: yearly(91000),
    regularPriceCopMonth: 136500,
    regularPriceCopYear: yearly(136500),
    launchMonths: 3,
    annualDiscountPercent: ANNUAL_DISCOUNT_PERCENT,
    trialDays: 0,
    features: FEATURES_ON,
    limits: PRO_LIMITS,
  },
  {
    id: 'plan_business',
    name: 'Business',
    priceCopMonth: 260000,
    priceCopYear: yearly(260000),
    regularPriceCopMonth: 390000,
    regularPriceCopYear: yearly(390000),
    launchMonths: 3,
    annualDiscountPercent: ANNUAL_DISCOUNT_PERCENT,
    trialDays: 0,
    features: FEATURES_ON,
    limits: BUSINESS_LIMITS,
  },
];

/** La prueba gratuita es el plan Gratuito durante 3 días. */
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
  features: { ...FEATURES_OFF },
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

export const billingFixture = {
  planId: 'plan_pro',
  status: 'trialing',
  trialDaysLeft: 2,
  renewalDate: new Date(Date.now() + 2 * 86400000).toISOString(),
  usage: {
    messages: { current: 1250, limit: 5000, percentage: 25 },
    contacts: { current: 400, limit: 2000, percentage: 20 },
    aiTokens: { current: 45000, limit: 100000, percentage: 45 },
  },
  history: [
    { id: 'inv_1', date: '2026-10-01', amount: 18000000, currency: 'COP', status: 'paid', pdfUrl: '#' },
  ],
};
