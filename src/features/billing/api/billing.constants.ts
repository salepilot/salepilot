import type { TranslationKey } from '@/shared/i18n/types';
import type { BillingInterval, SubscriptionViewModel } from './mappers';

/** Mensaje técnico interno (la UI usa el catálogo i18n). */
export const EMPTY_BILLING_ERROR = 'Respuesta vacía del servidor (facturación)';

/** Identificador del contrato → clave corta que usa la interfaz. */
export const PLAN_KEY = { plan_free: 'free', plan_pro: 'pro', plan_business: 'business' } as const;

/** Unidad con la que se muestra el consumo de cada límite del plan. */
export const LIMIT_UNIT: Record<string, TranslationKey> = {
  messages_month: 'billing.unitMessages',
  seats: 'billing.unitAgents',
  channels: 'billing.unitChannels',
  connectors: 'billing.unitConnectors',
  ai_tokens: 'billing.unitTokens',
};

export const STATUS_LABEL: Record<SubscriptionViewModel['status'], TranslationKey> = {
  trialing: 'billing.status.trialing',
  active: 'billing.status.active',
  past_due: 'billing.status.past_due',
  canceled: 'billing.status.canceled',
  trial_expired: 'billing.status.trial_expired',
  free: 'billing.status.free',
};

export const FEATURE_LABEL: Record<string, TranslationKey> = {
  'channels.instagram': 'billing.featureLabel.channels_instagram',
  'bot.simulator': 'billing.featureLabel.bot_simulator',
  'bot.simulator.ai': 'billing.featureLabel.bot_simulator_ai',
  'analytics.export': 'billing.featureLabel.analytics_export',
  'store.assistant': 'billing.featureLabel.store_assistant',
};

export const LIMIT_LABEL: Record<string, TranslationKey> = {
  messages_month: 'billing.limitLabel.messages_month',
  channels: 'billing.limitLabel.channels',
  seats: 'billing.limitLabel.seats',
  connectors: 'billing.limitLabel.connectors',
  ai_tokens: 'billing.limitLabel.ai_tokens',
};

/** Vista guardada del historial de consumo (preferencia de pantalla, no un dato personal). */
export const USAGE_VIEW_STORAGE_KEY = 'salepilot.ui.billing.usage-history.view';
export const USAGE_VIEW_MODES = ['chart', 'table'] as const;
export const USAGE_VIEW_DEFAULT = 'chart' as const;

/** Plan de pago al que se puede pasar desde cada plan (el servidor valida el cambio). */
export const NEXT_PLAN: Partial<Record<SubscriptionViewModel['plan'], SubscriptionViewModel['plan']>> = { free: 'pro', pro: 'business' };

/** Periodo de cobro. El valor viaja al contrato (`interval` del checkout). */
export const INTERVAL = { month: 'month', year: 'year' } as const;
export const DEFAULT_INTERVAL: BillingInterval = INTERVAL.month;
export const INTERVAL_OPTIONS: readonly { value: BillingInterval; label: TranslationKey }[] = [
  { value: INTERVAL.month, label: 'billing.interval.month' },
  { value: INTERVAL.year, label: 'billing.interval.year' },
];
