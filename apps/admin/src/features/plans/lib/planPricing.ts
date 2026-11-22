import { MONTHS_IN_YEAR } from './plans.constants';

export interface PricingInput {
  costCopMonth: number;
  launchMultiplier: number;
  regularMultiplier: number;
  launchMonths: number;
  annualDiscountPercent: number;
}

export interface PricingResult {
  launchPriceCopMonth: number;
  regularPriceCopMonth: number;
  priceCopYear: number;
  regularPriceCopYear: number;
}

/**
 * Vista previa del precio que resulta. Espejo de la regla del servidor (`launchPriceOf`, `regularPriceOf`,
 * `priceCopYear`): lo que se ve aquí es una estimación mientras se escribe; el valor definitivo lo calcula el servidor
 * al guardar y es el que vuelve en la respuesta.
 */
export const previewPricing = (input: PricingInput): PricingResult => {
  const launch = Math.round(input.costCopMonth * input.launchMultiplier);
  const regular = Math.round(launch * input.regularMultiplier);
  const keep = 1 - input.annualDiscountPercent / 100;
  return {
    launchPriceCopMonth: launch,
    regularPriceCopMonth: regular,
    priceCopYear: Math.round((input.launchMonths * launch + (MONTHS_IN_YEAR - input.launchMonths) * regular) * keep),
    regularPriceCopYear: Math.round(MONTHS_IN_YEAR * regular * keep),
  };
};
