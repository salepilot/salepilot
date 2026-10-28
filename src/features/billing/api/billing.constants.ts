import type { TranslationKey } from '@/shared/i18n/types';
import type { SubscriptionViewModel } from './mappers';

/** Mensaje técnico interno (la UI usa el catálogo i18n). */
export const EMPTY_BILLING_ERROR = 'Respuesta vacía del servidor (facturación)';

/** Identificador del contrato → clave corta que usa la interfaz. */
export const PLAN_KEY = { plan_free: 'free', plan_pro: 'pro', plan_business: 'business' } as const;
export const USAGE_MESSAGES_METRIC = 'messages_month';

/** Métricas con límite que se muestran como barras de consumo. */
export const USAGE_BARS: readonly { metric: string; label: TranslationKey; unit: TranslationKey }[] = [
  { metric: 'messages_month', label: 'billing.messagesMonth', unit: 'billing.unitMessages' },
  { metric: 'seats', label: 'billing.seats', unit: 'billing.unitAgents' },
  { metric: 'channels', label: 'billing.channels', unit: 'billing.unitChannels' },
  { metric: 'connectors', label: 'billing.connectors', unit: 'billing.unitConnectors' },
];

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
