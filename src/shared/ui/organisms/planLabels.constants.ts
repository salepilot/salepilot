import type { TranslationKey } from '@/shared/i18n/types';

/** Métricas y funciones del contrato que se muestran al comparar planes. */
export const PLAN_LIMIT_KEYS: readonly { metric: string; label: TranslationKey }[] = [
  { metric: 'messages_month', label: 'billing.limitLabel.messages_month' },
  { metric: 'channels', label: 'billing.limitLabel.channels' },
  { metric: 'seats', label: 'billing.limitLabel.seats' },
  { metric: 'connectors', label: 'billing.limitLabel.connectors' },
];

export const PLAN_FEATURE_KEYS: readonly { feature: string; label: TranslationKey }[] = [
  { feature: 'channels.instagram', label: 'billing.featureLabel.channels_instagram' },
  { feature: 'bot.simulator', label: 'billing.featureLabel.bot_simulator' },
  { feature: 'bot.simulator.ai', label: 'billing.featureLabel.bot_simulator_ai' },
  { feature: 'analytics.export', label: 'billing.featureLabel.analytics_export' },
  { feature: 'store.assistant', label: 'billing.featureLabel.store_assistant' },
  { feature: 'assistant.citations', label: 'billing.featureLabel.assistant_citations' },
  { feature: 'crm.pipeline', label: 'billing.featureLabel.crm_pipeline' },
  { feature: 'payments.in_chat', label: 'billing.featureLabel.payments_in_chat' },
  { feature: 'bookings', label: 'billing.featureLabel.bookings' },
];
