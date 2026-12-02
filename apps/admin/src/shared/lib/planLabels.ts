import type { TranslationKey } from '@/shared/i18n';

/**
 * Las claves del contrato llevan puntos (`booking.professionals`, `channels.instagram`): se traducen con un mapa y no con una
 * ruta del catálogo. Una clave nueva del servidor sin texto aquí se muestra con su clave técnica (nunca se pierde).
 */
export const LIMIT_LABEL_KEYS: Readonly<Record<string, TranslationKey>> = {
  messages_month: 'plans.limits.messages_month',
  channels: 'plans.limits.channels',
  seats: 'plans.limits.seats',
  connectors: 'plans.limits.connectors',
  ai_tokens: 'plans.limits.ai_tokens',
  import_rows_per_job: 'plans.limits.import_rows_per_job',
  bookings_month: 'plans.limits.bookings_month',
  'booking.professionals': 'plans.limits.bookingProfessionals',
};

export const FEATURE_LABEL_KEYS: Readonly<Record<string, TranslationKey>> = {
  'channels.instagram': 'plans.features.channelsInstagram',
  'bot.simulator': 'plans.features.botSimulator',
  'bot.simulator.ai': 'plans.features.botSimulatorAi',
  'analytics.export': 'plans.features.analyticsExport',
  'store.assistant': 'plans.features.storeAssistant',
  'assistant.citations': 'plans.features.assistantCitations',
  'payments.in_chat': 'plans.features.paymentsInChat',
  bookings: 'plans.features.bookings',
  'bookings.recurrence': 'plans.features.bookingsRecurrence',
  'bookings.waitlist': 'plans.features.bookingsWaitlist',
  'bookings.deposits': 'plans.features.bookingsDeposits',
  'crm.pipeline': 'plans.features.crmPipeline',
  'connectors.custom_webhook': 'plans.features.connectorsCustomWebhook',
  'integrations.shipping': 'plans.features.integrationsShipping',
  'integrations.invoicing': 'plans.features.integrationsInvoicing',
  'integrations.catalog.meta': 'plans.features.integrationsCatalogMeta',
  'integrations.catalog.google': 'plans.features.integrationsCatalogGoogle',
};
