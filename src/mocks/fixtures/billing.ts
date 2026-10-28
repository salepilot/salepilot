export const billingPlansFixture = [
  {
    id: 'plan_free',
    name: 'Gratuito',
    priceCopMonth: 0,
    priceCopYear: 0,
    trialDays: 0,
    features: {
      'channels.instagram': false,
      'bot.simulator': false,
      'bot.simulator.ai': false,
      'analytics.export': false,
      'store.assistant': false,
    },
    limits: {
      messages_month: 500,
      channels: 1,
      seats: 1,
      connectors: 1,
      ai_tokens: 1000000,
    },
  },
  {
    id: 'plan_pro',
    name: 'Pro',
    priceCopMonth: 18000000,
    priceCopYear: 180000000,
    trialDays: 3,
    features: {
      'channels.instagram': true,
      'bot.simulator': true,
      'bot.simulator.ai': true,
      'analytics.export': true,
      'store.assistant': true,
    },
    limits: {
      messages_month: 5000,
      channels: 5,
      seats: 5,
      connectors: 5,
      ai_tokens: 10000000,
    },
  },
  {
    id: 'plan_business',
    name: 'Business',
    priceCopMonth: 45000000,
    priceCopYear: 450000000,
    trialDays: 3,
    features: {
      'channels.instagram': true,
      'bot.simulator': true,
      'bot.simulator.ai': true,
      'analytics.export': true,
      'store.assistant': true,
    },
    limits: {
      messages_month: 25000,
      channels: 20,
      seats: 20,
      connectors: 20,
      ai_tokens: 50000000,
    },
  },
];

export const billingSubscriptionFixture = {
  plan: 'pro' as const,
  status: 'trialing' as const,
  trialEndsAt: new Date(Date.now() + 2 * 86400000).toISOString(),
  currentPeriodEnd: new Date(Date.now() + 2 * 86400000).toISOString(),
  cancelAtPeriodEnd: false,
  serverTime: new Date().toISOString(),
};

export const billingEntitlementsFixture = {
  limits: {
    messages_month: 5000,
    channels: 5,
    seats: 5,
    connectors: 5,
    ai_tokens: 10000000,
  },
  features: {
    'channels.instagram': true,
    'bot.simulator': true,
    'bot.simulator.ai': true,
    'analytics.export': true,
    'store.assistant': true,
  },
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
