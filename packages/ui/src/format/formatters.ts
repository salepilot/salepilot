import { CALENDAR_TIME_ZONE, CURRENCY, LOCALE, TIME_ZONE } from './format.constants';

/**
 * Formateadores compartidos (es-CO, COP sin decimales, America/Bogota). Sin i18n: solo `Intl`. Los textos con palabras
 * (p. ej. «hace 5 min») viven en el catálogo de cada app.
 */

/**
 * Copia mínima de `hasMoneyFraction` de `src/shared/commerce/money.ts` (este paquete no puede importar de `src/`):
 * `true` si el monto tiene parte decimal tras redondear a centésimas (mitad hacia arriba).
 */
const hasMoneyFraction = (amount: number): boolean => !Number.isInteger(Math.round((amount + Number.EPSILON) * 100) / 100);

const wholeCurrencyFormat = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY, maximumFractionDigits: 0, minimumFractionDigits: 0 });
const fractionCurrencyFormat = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY, maximumFractionDigits: 2, minimumFractionDigits: 2 });
const fractionNumberFormat = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** COP: entero sin decimales («$28.900»); con fracción, dos decimales («$28.900,50»). Mismo contrato que el panel. */
export const formatCurrencyCOP = (amount: number): string =>
  (hasMoneyFraction(amount) ? fractionCurrencyFormat : wholeCurrencyFormat).format(amount);

/** Importe sin símbolo con la misma regla que `formatCurrencyCOP`. */
export const formatMoneyNumber = (amount: number): string =>
  hasMoneyFraction(amount) ? fractionNumberFormat.format(amount) : integerFormat.format(amount);

/** Fecha y hora en America/Bogota. Una fecha inválida produce cadena vacía. */
export const formatDateTime = (date: Date | string | number, options?: Intl.DateTimeFormatOptions): string => {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return '';
  return new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, dateStyle: 'medium', timeStyle: 'short', ...options }).format(value);
};

/** Segundos a «m:ss» (cuentas atrás). */
export const formatCountdown = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
};

/** A partir de este valor la cifra se abrevia en las tarjetas de métricas (misma regla en el panel y el admin). */
export const METRIC_COMPACT_THRESHOLD = 1_000_000;

const integerFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const compactFormat = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });
const hugeFormat = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumSignificantDigits: 3 });

/** Cifra preparada para `StatCard`: el mismo contrato que `toMetricNumber`/`toMetricCurrency` del panel. */
export interface MetricNumber {
  /** Texto visible (abreviado desde un millón). */
  display: string;
  /** Valor exacto con separadores, sin símbolo. */
  exact: string;
  /** Valor exacto completo, con símbolo de moneda si aplica (para `title` y lectores de pantalla). */
  exactFull: string;
  /** Símbolo de moneda aislado (`$`), o cadena vacía. */
  symbol: string;
  /** true cuando `display` está abreviado. */
  compact: boolean;
}

/** Cifra para una tarjeta: abreviada si es grande y con el valor exacto a mano. */
export const toMetricNumber = (value: number): MetricNumber => {
  const compact = Math.abs(value) >= METRIC_COMPACT_THRESHOLD;
  const format = Math.abs(value) >= 1_000_000_000 ? hugeFormat : compactFormat;
  const exact = integerFormat.format(value);
  return { display: compact ? format.format(value) : exact, exact, exactFull: exact, symbol: '', compact };
};

/** Entero con separadores es-CO (ejes y tablas). */
export const formatNumber = (value: number): string => integerFormat.format(value);

/** Proporción (0 a 1) como porcentaje con un decimal, p. ej. 0,845 → «84,5 %». */
export const formatPercent = (ratio: number): string =>
  new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 1 }).format(ratio);

/** Fecha de calendario `AAAA-MM-DD` sin desplazarla por zona horaria. */
export const formatCalendarDate = (date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string => {
  const value = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(value.getTime())) return '';
  return new Intl.DateTimeFormat(LOCALE, { timeZone: CALENDAR_TIME_ZONE, ...options }).format(value);
};

/** Hora (hh:mm) en America/Bogota. */
export const formatTime = (date: Date): string =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' }).format(date);
