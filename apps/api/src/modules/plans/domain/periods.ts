import type { BillingInterval } from './subscription.js';

export const DAY_MS = 86_400_000;

/** Suma meses en UTC (el día 31 + 1 mes cae en el mes siguiente, igual que `Date.setUTCMonth`). */
export const addMonths = (from: Date, months: number): Date => {
  const result = new Date(from.getTime());
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
};

export const addDays = (from: Date, days: number): Date => new Date(from.getTime() + days * DAY_MS);

const monthsOf = (interval: BillingInterval): number => (interval === 'month' ? 1 : 12);

/** Fin del periodo que empieza en `start`. */
export const periodEndFrom = (start: Date, interval: BillingInterval): Date => addMonths(start, monthsOf(interval));

/** Inicio del periodo que termina en `end`. */
export const periodStartOf = (end: Date, interval: BillingInterval): Date => addMonths(end, -monthsOf(interval));
