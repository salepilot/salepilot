/**
 * Rangos que el Control Plane admite al editar un plan (los mismos del contrato `CpPlanUpdate`). El módulo `plans`
 * vuelve a validarlos con sus propias invariantes (`catalogIssues`): son dos barreras, no una duplicación de reglas.
 */
export const CATALOG_RANGES = {
  limit: { min: 0, max: 10_000_000_000 },
  costCopMonth: { min: 0, max: 100_000_000 },
  multiplier: { min: 1, max: 5 },
  launchMonths: { min: 0, max: 12 },
  annualDiscountPercent: { min: 0, max: 50 },
  trialDays: { min: 0, max: 30 },
  trialDataRetentionDays: { min: 30, max: 365 },
} as const;
