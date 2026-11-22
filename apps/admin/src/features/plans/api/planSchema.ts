import { z } from 'zod';
import { cpRoleSchema } from '@salepilot/auth-rbac';
import { LIMITS, FEATURES, PLAN_IDS, RANGES } from '../lib/plans.constants';

const limitValue = z.number().int().min(RANGES.limit.min).max(RANGES.limit.max);

/**
 * Catálogo de planes tal como lo entrega la API (`CpPlanCatalog`). Todo input externo se valida con Zod, también lo
 * que el contrato tipa. Las claves del contrato llevan puntos (`booking.professionals`): se validan una a una.
 */
const limitsSchema = z.object({
  messages_month: limitValue,
  channels: limitValue,
  seats: limitValue,
  connectors: limitValue,
  ai_tokens: limitValue,
  import_rows_per_job: limitValue,
  bookings_month: limitValue,
  'booking.professionals': limitValue,
});

const featuresSchema = z.object({
  'channels.instagram': z.boolean(),
  'bot.simulator': z.boolean(),
  'bot.simulator.ai': z.boolean(),
  'analytics.export': z.boolean(),
  'store.assistant': z.boolean(),
  'assistant.citations': z.boolean(),
  'payments.in_chat': z.boolean(),
  bookings: z.boolean(),
  'bookings.recurrence': z.boolean(),
  'bookings.waitlist': z.boolean(),
  'bookings.deposits': z.boolean(),
  'crm.pipeline': z.boolean(),
  'connectors.custom_webhook': z.boolean(),
});

export const commercialSchema = z.object({
  launchMultiplier: z.number().min(RANGES.multiplier.min).max(RANGES.multiplier.max),
  regularMultiplier: z.number().min(RANGES.multiplier.min).max(RANGES.multiplier.max),
  launchMonths: z.number().int().min(RANGES.launchMonths.min).max(RANGES.launchMonths.max),
  annualDiscountPercent: z.number().int().min(RANGES.annualDiscountPercent.min).max(RANGES.annualDiscountPercent.max),
  trialDays: z.number().int().min(RANGES.trialDays.min).max(RANGES.trialDays.max),
  trialDataRetentionDays: z.number().int().min(RANGES.trialDataRetentionDays.min).max(RANGES.trialDataRetentionDays.max),
});
export type Commercial = z.infer<typeof commercialSchema>;

export const planSchema = z.object({
  id: z.enum(PLAN_IDS),
  name: z.string(),
  costCopMonth: z.number().int().nonnegative(),
  launchPriceCopMonth: z.number().int().nonnegative(),
  regularPriceCopMonth: z.number().int().nonnegative(),
  priceCopYear: z.number().int().nonnegative(),
  regularPriceCopYear: z.number().int().nonnegative(),
  limits: limitsSchema,
  features: featuresSchema,
});
export type Plan = z.infer<typeof planSchema>;

export const planCatalogSchema = z.object({
  items: z.array(planSchema),
  commercial: commercialSchema,
  version: z.number().int().nonnegative(),
  updatedAt: z.string().nullish(),
  updatedByRole: cpRoleSchema.nullish(),
});
export type PlanCatalog = z.infer<typeof planCatalogSchema>;

/** Las claves del esquema deben ser exactamente las del descriptor: si el contrato añade una, esta guarda lo avisa en pruebas. */
export const SCHEMA_LIMIT_KEYS: readonly string[] = Object.keys(limitsSchema.shape);
export const SCHEMA_FEATURE_KEYS: readonly string[] = Object.keys(featuresSchema.shape);
export const DESCRIPTOR_LIMIT_KEYS: readonly string[] = LIMITS.map((limit) => limit.key);
export const DESCRIPTOR_FEATURE_KEYS: readonly string[] = FEATURES.map((feature) => feature.key);
