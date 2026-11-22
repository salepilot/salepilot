import { LOCALE, TIME_ZONE, CURRENCY } from './format.constants';
import { t } from './i18n';
import { hasMoneyFraction } from '../commerce/money';

const wholeCurrencyFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});
const fractionCurrencyFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

/**
 * Helper de formateo de moneda en Pesos Colombianos (COP). Un monto entero se muestra sin decimales («$28.900»);
 * uno con fracción, con dos («$28.900,50»), porque el contrato admite hasta dos decimales.
 */
export function formatCurrencyCOP(amount: number): string {
  return (hasMoneyFraction(amount) ? fractionCurrencyFormat : wholeCurrencyFormat).format(amount);
}

/**
 * Helper de formateo de fecha y hora bajo zona horaria America/Bogota.
 */
export function formatDateTime(
  date: Date | string | number,
  options?: Intl.DateTimeFormatOptions
): string {
  const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';

  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
    ...options,
  };
  return new Intl.DateTimeFormat(LOCALE, defaultOptions).format(d);
}

/**
 * Helper de fecha simple (sin hora).
 */
export function formatDate(
  date: Date | string | number,
  options?: Intl.DateTimeFormatOptions
): string {
  const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';

  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: TIME_ZONE,
    dateStyle: 'medium',
    ...options,
  }).format(d);
}

/**
 * Helper de tiempo relativo (ej. "hace 5 min").
 */
export function formatRelativeTime(date: Date | string | number): string {
  const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';

  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - d.getTime()) / 1000);

  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (Math.abs(diffInSeconds) < 60) return t('common.now');
  if (Math.abs(diffInMinutes) < 60) return rtf.format(-diffInMinutes, 'minute');
  
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (Math.abs(diffInHours) < 24) return rtf.format(-diffInHours, 'hour');
  
  const diffInDays = Math.floor(diffInHours / 24);
  if (Math.abs(diffInDays) < 7) return rtf.format(-diffInDays, 'day');

  return formatDate(d);
}

/**
 * Helper para formatear duraciones (ej. "2m 35s").
 */
export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  if (mins > 0) {
    return `${mins}m ${s}s`;
  }
  return `${s}s`;
}

/**
 * Helper de plurales en español (es-CO) usando Intl.PluralRules.
 */
export function formatPlural(
  count: number,
  singular: string,
  plural: string
): string {
  const pr = new Intl.PluralRules(LOCALE);
  const rule = pr.select(count);
  return rule === 'one' ? `${count} ${singular}` : `${count} ${plural}`;
}

/**
 * Helper de número general con separadores colombianos (puntos de miles).
 */
export function formatNumber(amount: number): string {
  return new Intl.NumberFormat(LOCALE, {
    maximumFractionDigits: 0,
  }).format(amount);
}

const fractionNumberFormat = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Importe sin símbolo con la misma regla que `formatCurrencyCOP`: entero sin decimales, con fracción a dos. */
export function formatMoneyNumber(amount: number): string {
  return hasMoneyFraction(amount) ? fractionNumberFormat.format(amount) : formatNumber(amount);
}

/**
 * Cifras de tarjetas y KPIs: por encima del millón se abrevian para que nunca desborden,
 * y siempre se conserva el valor exacto para el `title` y para lectores de pantalla.
 */
export interface MetricNumber {
  /** Texto visible (abreviado si procede). */
  display: string;
  /** Valor exacto con separadores, sin símbolo. */
  exact: string;
  /** Valor exacto completo, con símbolo de moneda si aplica. */
  exactFull: string;
  /** Símbolo de moneda aislado (`$`), o cadena vacía. */
  symbol: string;
  /** true cuando `display` está abreviado. */
  compact: boolean;
}

/** A partir de este valor la cifra se abrevia en las tarjetas. */
export const METRIC_COMPACT_THRESHOLD = 1_000_000;

const compactNumberFormat = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });
/** Por encima de mil millones se limita a 3 cifras significativas para que siga siendo corto («1230 M»). */
const hugeNumberFormat = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumSignificantDigits: 3 });
const currencyFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  currencyDisplay: 'narrowSymbol',
  maximumFractionDigits: 0,
});
const compactCurrencyFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  currencyDisplay: 'narrowSymbol',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const hugeCurrencyFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  currencyDisplay: 'narrowSymbol',
  notation: 'compact',
  maximumSignificantDigits: 3,
});

const BILLION = 1_000_000_000;

const numberFormatter = (value: number): Intl.NumberFormat =>
  Math.abs(value) >= BILLION ? hugeNumberFormat : compactNumberFormat;

const currencyFormatter = (value: number): Intl.NumberFormat =>
  Math.abs(value) >= BILLION ? hugeCurrencyFormat : compactCurrencyFormat;

const CURRENCY_SYMBOL = currencyFormat.formatToParts(0).find((part) => part.type === 'currency')?.value ?? '$';

const currencyAmount = (formatter: Intl.NumberFormat, value: number): string =>
  formatter
    .formatToParts(value)
    .filter((part) => part.type !== 'currency')
    .map((part) => part.value)
    .join('')
    .trim();

/** Prepara un número para una tarjeta: abreviado si es grande y con el exacto a mano. */
export function toMetricNumber(value: number): MetricNumber {
  const compact = Math.abs(value) >= METRIC_COMPACT_THRESHOLD;
  return {
    display: compact ? numberFormatter(value).format(value) : formatNumber(value),
    exact: formatNumber(value),
    exactFull: formatNumber(value),
    symbol: '',
    compact,
  };
}

/** Igual que `toMetricNumber` para moneda: el símbolo viaja separado de la cifra. */
export function toMetricCurrency(value: number): MetricNumber {
  const compact = Math.abs(value) >= METRIC_COMPACT_THRESHOLD;
  return {
    display: compact ? currencyAmount(currencyFormatter(value), value) : formatMoneyNumber(value),
    exact: formatMoneyNumber(value),
    exactFull: `${CURRENCY_SYMBOL} ${formatMoneyNumber(value)}`,
    symbol: CURRENCY_SYMBOL,
    compact,
  };
}

/** Proporción (0 a 1) como porcentaje entero, p. ej. 0,84 → «84 %». */
export function formatPercent(ratio: number): string {
  return new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 }).format(ratio);
}
