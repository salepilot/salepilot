import { FEATURE_KEYS, LIMIT_KEYS, type CatalogConfig, type PlanId } from './catalog.js';

const COMMERCIAL_KEYS = [
  'launchMultiplier',
  'regularMultiplier',
  'launchMonths',
  'annualDiscountPercent',
  'trialDays',
  'trialDataRetentionDays',
] as const;

/**
 * Resumen legible de lo que cambió en un plan (para el Audit Log). Solo valores del catálogo: sin datos de personas.
 * Máximo 480 caracteres, el tope del resumen de auditoría.
 */
export const describeCatalogChange = (planId: PlanId, before: CatalogConfig, after: CatalogConfig): string => {
  const parts: string[] = [];
  const b = before.plans[planId];
  const a = after.plans[planId];
  if (b.costCopMonth !== a.costCopMonth) {
    parts.push(`costo ${b.costCopMonth} → ${a.costCopMonth}`);
  }
  for (const key of LIMIT_KEYS) {
    if (b.limits[key] !== a.limits[key]) {
      parts.push(`${key} ${b.limits[key]} → ${a.limits[key]}`);
    }
  }
  for (const key of FEATURE_KEYS) {
    if (b.features[key] !== a.features[key]) {
      parts.push(`${key} ${a.features[key] ? 'activada' : 'desactivada'}`);
    }
  }
  for (const key of COMMERCIAL_KEYS) {
    if (before.commercial[key] !== after.commercial[key]) {
      parts.push(`${key} ${before.commercial[key]} → ${after.commercial[key]}`);
    }
  }
  const text = parts.length === 0 ? 'Sin cambios de valores.' : parts.join('; ');
  const full = `${planId}: ${text}`;
  return full.length > 480 ? `${full.slice(0, 477)}...` : full;
};
