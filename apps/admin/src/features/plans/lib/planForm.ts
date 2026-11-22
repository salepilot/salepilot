import { z } from 'zod';
import { formatNumber, t } from '@/shared/i18n';
import type { Commercial, Plan } from '../api/planSchema';
import {
  COMMERCIAL_FIELDS,
  FEATURE_FIELDS,
  FEATURES,
  LIMIT_FIELDS,
  LIMITS,
  RANGES,
} from './plans.constants';

const rangeMessage = (range: { min: number; max: number }): string => t('plans.editor.rangeError', { min: formatNumber(range.min), max: formatNumber(range.max) });
const numberOf = (range: { min: number; max: number }, integer: boolean) => {
  const base = z.number({ error: t('plans.editor.numberRequired') });
  const typed = integer ? base.int(t('plans.editor.integerRequired')) : base;
  return typed.min(range.min, rangeMessage(range)).max(range.max, rangeMessage(range));
};
const twoDecimals = (value: number): boolean => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
const multiplier = numberOf(RANGES.multiplier, false).refine(twoDecimals, { message: t('plans.editor.decimalsError') });

/** Valores del formulario del editor: nombres de campo sin puntos (los de `plans.constants`). */
export const planFormSchema = z.object({
  costCopMonth: numberOf(RANGES.costCopMonth, true),
  limits: z.record(z.enum(LIMIT_FIELDS), numberOf(RANGES.limit, true)),
  features: z.record(z.enum(FEATURE_FIELDS), z.boolean()),
  commercial: z.object({
    launchMultiplier: multiplier,
    regularMultiplier: multiplier,
    launchMonths: numberOf(RANGES.launchMonths, true),
    annualDiscountPercent: numberOf(RANGES.annualDiscountPercent, true),
    trialDays: numberOf(RANGES.trialDays, true),
    trialDataRetentionDays: numberOf(RANGES.trialDataRetentionDays, true),
  }),
});
export type PlanFormValues = z.infer<typeof planFormSchema>;

/** Cuerpo de `PUT /cp/plans/{planId}` sin el motivo (límites y funciones con las claves del contrato). */
export interface PlanChange {
  costCopMonth: number;
  limits: Plan['limits'];
  features: Plan['features'];
  commercial: Commercial;
}

export const valuesFromPlan = (plan: Plan, commercial: Commercial): PlanFormValues => ({
  costCopMonth: plan.costCopMonth,
  limits: {
    messagesMonth: plan.limits.messages_month,
    channels: plan.limits.channels,
    seats: plan.limits.seats,
    connectors: plan.limits.connectors,
    aiTokens: plan.limits.ai_tokens,
    importRowsPerJob: plan.limits.import_rows_per_job,
    bookingsMonth: plan.limits.bookings_month,
    bookingProfessionals: plan.limits['booking.professionals'],
  },
  features: {
    channelsInstagram: plan.features['channels.instagram'],
    botSimulator: plan.features['bot.simulator'],
    botSimulatorAi: plan.features['bot.simulator.ai'],
    analyticsExport: plan.features['analytics.export'],
    storeAssistant: plan.features['store.assistant'],
    assistantCitations: plan.features['assistant.citations'],
    paymentsInChat: plan.features['payments.in_chat'],
    bookings: plan.features.bookings,
    bookingsRecurrence: plan.features['bookings.recurrence'],
    bookingsWaitlist: plan.features['bookings.waitlist'],
    bookingsDeposits: plan.features['bookings.deposits'],
    crmPipeline: plan.features['crm.pipeline'],
    connectorsCustomWebhook: plan.features['connectors.custom_webhook'],
  },
  commercial: { ...commercial },
});

export const changeFromValues = (values: PlanFormValues): PlanChange => ({
  costCopMonth: values.costCopMonth,
  limits: {
    messages_month: values.limits.messagesMonth,
    channels: values.limits.channels,
    seats: values.limits.seats,
    connectors: values.limits.connectors,
    ai_tokens: values.limits.aiTokens,
    import_rows_per_job: values.limits.importRowsPerJob,
    bookings_month: values.limits.bookingsMonth,
    'booking.professionals': values.limits.bookingProfessionals,
  },
  features: {
    'channels.instagram': values.features.channelsInstagram,
    'bot.simulator': values.features.botSimulator,
    'bot.simulator.ai': values.features.botSimulatorAi,
    'analytics.export': values.features.analyticsExport,
    'store.assistant': values.features.storeAssistant,
    'assistant.citations': values.features.assistantCitations,
    'payments.in_chat': values.features.paymentsInChat,
    bookings: values.features.bookings,
    'bookings.recurrence': values.features.bookingsRecurrence,
    'bookings.waitlist': values.features.bookingsWaitlist,
    'bookings.deposits': values.features.bookingsDeposits,
    'crm.pipeline': values.features.crmPipeline,
    'connectors.custom_webhook': values.features.connectorsCustomWebhook,
  },
  commercial: { ...values.commercial },
});

/** Identificador de la línea de costo en la confirmación (clave estable, no es texto visible). */
const COST_LINE_ID = 'costCopMonth';

export interface PlanDiffLine {
  id: string;
  label: string;
  from: string;
  to: string;
}

/** Qué cambia respecto al plan guardado: una línea por valor distinto (para la confirmación). */
export const diffPlan = (initial: PlanFormValues, next: PlanFormValues, format: (value: number) => string): PlanDiffLine[] => {
  const lines: PlanDiffLine[] = [];
  if (initial.costCopMonth !== next.costCopMonth) {
    lines.push({ id: COST_LINE_ID, label: t('plans.editor.pricing.cost'), from: format(initial.costCopMonth), to: format(next.costCopMonth) });
  }
  for (const limit of LIMITS) {
    const before = initial.limits[limit.field];
    const after = next.limits[limit.field];
    if (before !== after) lines.push({ id: limit.field, label: t(limit.labelKey), from: format(before), to: format(after) });
  }
  for (const feature of FEATURES) {
    const before = initial.features[feature.field];
    const after = next.features[feature.field];
    if (before !== after) {
      lines.push({ id: feature.field, label: t(feature.labelKey), from: stateLabel(before), to: stateLabel(after) });
    }
  }
  for (const field of COMMERCIAL_FIELDS) {
    const before = initial.commercial[field.field];
    const after = next.commercial[field.field];
    if (before !== after) lines.push({ id: field.field, label: t(field.labelKey), from: String(before), to: String(after) });
  }
  return lines;
};

const stateLabel = (on: boolean): string => (on ? t('plans.confirm.enabled') : t('plans.confirm.disabled'));
