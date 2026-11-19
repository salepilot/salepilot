import { CURRENCY, LOCALE, TIME_ZONE } from './format.constants';

/** COP sin decimales (CLAUDE.md): maximumFractionDigits 0. */
export const formatCurrencyCOP = (amount: number): string =>
  new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(amount);

/** Fecha y hora en America/Bogota. Una fecha inválida produce cadena vacía. */
export const formatDateTime = (date: Date | string | number, options?: Intl.DateTimeFormatOptions): string => {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return '';
  return new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, dateStyle: 'medium', timeStyle: 'short', ...options }).format(value);
};

/** Segundos a «m:ss» (cuenta atrás de inactividad). */
export const formatCountdown = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
};
