import type { TranslationKey } from '@/shared/i18n';

/**
 * PROPUESTA (ajustable): rangos de edición de los planes. Espejo de `CpPlanUpdate` del contrato y de `CATALOG_RANGES`
 * de la API. El servidor valida siempre: esto solo evita una petición que se sabe inválida.
 */
export const PLAN_IDS = ['plan_free', 'plan_pro', 'plan_business'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export const RANGES = {
  limit: { min: 0, max: 10_000_000_000 },
  costCopMonth: { min: 0, max: 100_000_000 },
  multiplier: { min: 1, max: 5 },
  launchMonths: { min: 0, max: 12 },
  annualDiscountPercent: { min: 0, max: 50 },
  trialDays: { min: 0, max: 30 },
  trialDataRetentionDays: { min: 30, max: 365 },
} as const;

export const REASON_MIN_LENGTH = 10;
export const REASON_MAX_LENGTH = 500;

/** Código de la API cuando la versión editada ya no es la vigente (409). */
export const VERSION_CONFLICT_CODE = 'version_conflict';

/** Contrato de error cuando la respuesta no cumple el esquema (502 propio del cliente). */
export const INVALID_RESPONSE = { status: 502, code: 'invalid_response', requestIdHeader: 'x-request-id' } as const;

/** Meses del año: base del precio del primer año (espejo de la regla del servidor). */
export const MONTHS_IN_YEAR = 12;

/** Límites del plan: clave del contrato, nombre de campo del formulario (sin puntos) y texto del catálogo. */
export const LIMITS = [
  { key: 'messages_month', field: 'messagesMonth', labelKey: 'plans.limitLabels.messagesMonth' },
  { key: 'channels', field: 'channels', labelKey: 'plans.limitLabels.channels' },
  { key: 'seats', field: 'seats', labelKey: 'plans.limitLabels.seats' },
  { key: 'connectors', field: 'connectors', labelKey: 'plans.limitLabels.connectors' },
  { key: 'ai_tokens', field: 'aiTokens', labelKey: 'plans.limitLabels.aiTokens' },
  { key: 'import_rows_per_job', field: 'importRowsPerJob', labelKey: 'plans.limitLabels.importRowsPerJob' },
  { key: 'bookings_month', field: 'bookingsMonth', labelKey: 'plans.limitLabels.bookingsMonth' },
  { key: 'booking.professionals', field: 'bookingProfessionals', labelKey: 'plans.limitLabels.bookingProfessionals' },
] as const satisfies readonly { key: string; field: string; labelKey: TranslationKey }[];

export type LimitKey = (typeof LIMITS)[number]['key'];
export type LimitField = (typeof LIMITS)[number]['field'];
export const LIMIT_FIELDS: [LimitField, ...LimitField[]] = [
  'messagesMonth',
  'channels',
  'seats',
  'connectors',
  'aiTokens',
  'importRowsPerJob',
  'bookingsMonth',
  'bookingProfessionals',
];

/** Funciones del plan: igual que los límites, con nombre de campo sin puntos. */
export const FEATURES = [
  { key: 'channels.instagram', field: 'channelsInstagram', labelKey: 'plans.featureLabels.channelsInstagram' },
  { key: 'bot.simulator', field: 'botSimulator', labelKey: 'plans.featureLabels.botSimulator' },
  { key: 'bot.simulator.ai', field: 'botSimulatorAi', labelKey: 'plans.featureLabels.botSimulatorAi' },
  { key: 'analytics.export', field: 'analyticsExport', labelKey: 'plans.featureLabels.analyticsExport' },
  { key: 'store.assistant', field: 'storeAssistant', labelKey: 'plans.featureLabels.storeAssistant' },
  { key: 'assistant.citations', field: 'assistantCitations', labelKey: 'plans.featureLabels.assistantCitations' },
  { key: 'payments.in_chat', field: 'paymentsInChat', labelKey: 'plans.featureLabels.paymentsInChat' },
  { key: 'bookings', field: 'bookings', labelKey: 'plans.featureLabels.bookings' },
  { key: 'bookings.recurrence', field: 'bookingsRecurrence', labelKey: 'plans.featureLabels.bookingsRecurrence' },
  { key: 'bookings.waitlist', field: 'bookingsWaitlist', labelKey: 'plans.featureLabels.bookingsWaitlist' },
  { key: 'bookings.deposits', field: 'bookingsDeposits', labelKey: 'plans.featureLabels.bookingsDeposits' },
  { key: 'crm.pipeline', field: 'crmPipeline', labelKey: 'plans.featureLabels.crmPipeline' },
  { key: 'connectors.custom_webhook', field: 'connectorsCustomWebhook', labelKey: 'plans.featureLabels.connectorsCustomWebhook' },
] as const satisfies readonly { key: string; field: string; labelKey: TranslationKey }[];

export type FeatureKey = (typeof FEATURES)[number]['key'];
export type FeatureField = (typeof FEATURES)[number]['field'];
export const FEATURE_FIELDS: [FeatureField, ...FeatureField[]] = [
  'channelsInstagram',
  'botSimulator',
  'botSimulatorAi',
  'analyticsExport',
  'storeAssistant',
  'assistantCitations',
  'paymentsInChat',
  'bookings',
  'bookingsRecurrence',
  'bookingsWaitlist',
  'bookingsDeposits',
  'crmPipeline',
  'connectorsCustomWebhook',
];

/** Parámetros comerciales (todo el catálogo): campo, texto y pista. */
export const COMMERCIAL_FIELDS = [
  { field: 'launchMultiplier', labelKey: 'plans.commercial.launchMultiplier', hintKey: 'plans.commercial.launchMultiplierHint', step: '0.01' },
  { field: 'regularMultiplier', labelKey: 'plans.commercial.regularMultiplier', hintKey: 'plans.commercial.regularMultiplierHint', step: '0.01' },
  { field: 'launchMonths', labelKey: 'plans.commercial.launchMonths', hintKey: 'plans.commercial.launchMonthsHint', step: '1' },
  { field: 'annualDiscountPercent', labelKey: 'plans.commercial.annualDiscountPercent', hintKey: 'plans.commercial.annualDiscountPercentHint', step: '1' },
  { field: 'trialDays', labelKey: 'plans.commercial.trialDays', hintKey: 'plans.commercial.trialDaysHint', step: '1' },
  { field: 'trialDataRetentionDays', labelKey: 'plans.commercial.trialDataRetentionDays', hintKey: 'plans.commercial.trialDataRetentionDaysHint', step: '1' },
] as const satisfies readonly { field: string; labelKey: TranslationKey; hintKey: TranslationKey; step: string }[];

export type CommercialField = (typeof COMMERCIAL_FIELDS)[number]['field'];

/** Límites que se resumen en la tarjeta del plan (los demás están en el editor). */
export const SUMMARY_LIMITS: readonly LimitKey[] = ['messages_month', 'channels', 'seats', 'ai_tokens'];

export const isPlanId = (value: string): value is PlanId => PLAN_IDS.some((id) => id === value);

/** Clave de la consulta del catálogo (cambia con ella la petición de `useCpQuery`). */
export const PLANS_QUERY_KEY = 'plans';
