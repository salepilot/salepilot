import type { Money } from '@/shared/api/money';
import { INTERVAL } from './billing.constants';
import type { BillingInterval, PlanViewModel } from './mappers';

export interface PlanPricing {
  price: Money;
  /** Valor al que pasa el plan después del periodo de lanzamiento. */
  regularPrice: Money;
  isYearly: boolean;
  isFree: boolean;
  hasPriceChange: boolean;
}

/** Precio de un plan en el periodo de cobro que se está mirando; lo calcula el servidor, aquí solo se elige. */
export const planPricing = (plan: PlanViewModel, interval: BillingInterval): PlanPricing => {
  const isYearly = interval === INTERVAL.year;
  const isFree = plan.priceMonthly.amount === 0;
  const price = isYearly ? plan.priceAnnually : plan.priceMonthly;
  const regularPrice = isYearly ? plan.regularPriceAnnually : plan.regularPriceMonthly;
  return { price, regularPrice, isYearly, isFree, hasPriceChange: !isFree && regularPrice.amount !== price.amount };
};
