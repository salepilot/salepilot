import type { components } from '@/shared/api';

type PurchaseRules = components['schemas']['StorePurchaseRules'];

export interface PurchaseRulesStatus {
  /** Hay un pedido mínimo y el carrito todavía no lo alcanza. */
  belowMinimum: boolean;
  /** Lo que falta para el pedido mínimo (0 si no aplica). */
  minimumMissingCop: number;
  /** Hay un umbral de envío gratis. */
  hasFreeShippingRule: boolean;
  /** El carrito ya alcanzó el umbral de envío gratis. */
  hasFreeShipping: boolean;
  /** Lo que falta para el envío gratis (0 si ya lo tiene o no hay regla). */
  freeShippingMissingCop: number;
  /** Avance hacia el envío gratis, de 0 a 100. */
  freeShippingProgress: number;
}

const PERCENT = 100;

/**
 * Lo que el carrito debe mostrar sobre las reglas de compra del propietario. Es solo guía: el servidor decide el
 * costo de envío y rechaza el pedido por debajo del mínimo; el front nunca aplica ni cobra nada por su cuenta.
 */
export const evaluatePurchaseRules = (totalCop: number, rules: PurchaseRules | undefined): PurchaseRulesStatus => {
  const minimum = rules?.minimumOrderCop ?? null;
  const freeFrom = rules?.freeShippingFromCop ?? null;
  const belowMinimum = minimum !== null && totalCop < minimum;
  const hasFreeShipping = freeFrom !== null && totalCop >= freeFrom;
  return {
    belowMinimum,
    minimumMissingCop: belowMinimum && minimum !== null ? minimum - totalCop : 0,
    hasFreeShippingRule: freeFrom !== null,
    hasFreeShipping,
    freeShippingMissingCop: freeFrom !== null && !hasFreeShipping ? freeFrom - totalCop : 0,
    freeShippingProgress: freeFrom === null ? 0 : Math.min(PERCENT, Math.floor((Math.max(totalCop, 0) / freeFrom) * PERCENT)),
  };
};
