import type { TranslationKey } from '@/shared/i18n/types';
import type { BillingInterval, InvoiceViewModel, SubscriptionViewModel } from './mappers';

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

/** Nombre visible de cada plan por clave corta (el servidor entrega el nombre en el catálogo; esto sirve para avisos de cambio programado). */
export const PLAN_LABEL = { free: 'Gratuito', pro: 'Pro', business: 'Business' } as const;

/** Cómo se cambia de plan: primer pago en la pasarela o cambio aplicado por el servidor. */
export const CHANGE_MODE = { checkout: 'checkout', change: 'in_place' } as const;
export type ChangeMode = (typeof CHANGE_MODE)[keyof typeof CHANGE_MODE];
/** Cuándo rige un cambio de plan (lo decide el servidor): ya o al final del periodo. */export type PlanChangeEffect = 'immediate' | 'period_end';

/** Clave corta → identificador del contrato para los planes de pago. */
export const PAID_PLAN_ID = { pro: 'plan_pro', business: 'plan_business' } as const;

export const INVOICE_STATUS_LABEL: Record<InvoiceViewModel['status'], TranslationKey> = {
  paid: 'billing.invoices.status.paid',
  open: 'billing.invoices.status.open',
  failed: 'billing.invoices.status.failed',
};

export const STATUS_LABEL: Record<SubscriptionViewModel['status'], TranslationKey> = {
  trialing: 'billing.status.trialing',
  active: 'billing.status.active',
  past_due: 'billing.status.past_due',
  canceled: 'billing.status.canceled',
  trial_expired: 'billing.status.trial_expired',
  free: 'billing.status.free',
};

/** Mensaje de la tarjeta «Tu plan» para los estados sin fecha de renovación (el servidor decide el estado). */
export const STATE_MESSAGE = {
  past_due: 'billing.stateMessage.past_due',
  trial_expired: 'billing.stateMessage.trial_expired',
  canceled: 'billing.stateMessage.canceled',
  free: 'billing.stateMessage.free',
} as const satisfies Record<string, TranslationKey>;

export const FEATURE_LABEL: Record<string, TranslationKey> = {
  'channels.instagram': 'billing.featureLabel.channels_instagram',
  'bot.simulator': 'billing.featureLabel.bot_simulator',
  'bot.simulator.ai': 'billing.featureLabel.bot_simulator_ai',
  'analytics.export': 'billing.featureLabel.analytics_export',
  'store.assistant': 'billing.featureLabel.store_assistant',
  'assistant.citations': 'billing.featureLabel.assistant_citations',
  'crm.pipeline': 'billing.featureLabel.crm_pipeline',
  'payments.in_chat': 'billing.featureLabel.payments_in_chat',
  bookings: 'billing.featureLabel.bookings',
};

export const LIMIT_LABEL: Record<string, TranslationKey> = {
  messages_month: 'billing.limitLabel.messages_month',
  channels: 'billing.limitLabel.channels',
  seats: 'billing.limitLabel.seats',
  connectors: 'billing.limitLabel.connectors',
  ai_tokens: 'billing.limitLabel.ai_tokens',
};

/** Periodo de cobro. El valor viaja al contrato (`interval` del checkout). */
export const INTERVAL = { month: 'month', year: 'year' } as const;
export const DEFAULT_INTERVAL: BillingInterval = INTERVAL.month;
export const INTERVAL_OPTIONS: readonly { value: BillingInterval; label: TranslationKey }[] = [
  { value: INTERVAL.month, label: 'billing.interval.month' },
  { value: INTERVAL.year, label: 'billing.interval.year' },
];

