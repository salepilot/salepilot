import type { TranslationKey } from '@/shared/i18n/types';
import { ApiError } from './client';

/**
 * Códigos de error del servidor que la interfaz explica con su propio texto del catálogo i18n. El mensaje que trae
 * la respuesta no se muestra nunca tal cual: puede cambiar de redacción o venir en otro idioma.
 */
const SERVER_ERROR_KEYS: Readonly<Record<string, TranslationKey>> = {
  slug_taken: 'serverErrors.slugTaken',
  sku_taken: 'serverErrors.skuTaken',
  name_taken: 'serverErrors.nameTaken',
  invalid_taxonomy: 'serverErrors.invalidTaxonomy',
  inventory_not_tracked: 'serverErrors.inventoryNotTracked',
  validation_failed: 'serverErrors.validation',
  validation_error: 'serverErrors.validation',
  not_found: 'serverErrors.notFound',
  plan_limit_reached: 'serverErrors.planLimit',
  feature_not_in_plan: 'serverErrors.featureNotInPlan',
  trial_expired: 'serverErrors.trialExpired',
  rate_limit_exceeded: 'serverErrors.rateLimited',
  payment_not_configured: 'serverErrors.paymentNotConfigured',
  payment_provider_error: 'serverErrors.paymentProviderError',
  conflict: 'serverErrors.conflict',
};

/** Clave del catálogo para el código del error, o `null` si no hay un texto propio para él. */
export const serverErrorKey = (error: unknown): TranslationKey | null =>
  error instanceof ApiError ? (SERVER_ERROR_KEYS[error.code] ?? null) : null;
