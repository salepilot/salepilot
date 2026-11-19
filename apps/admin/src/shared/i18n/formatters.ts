import { CALENDAR_TIME_ZONE, CURRENCY, LOCALE, TIME_ZONE } from './format.constants';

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

/** A partir de este valor la cifra se abrevia en las tarjetas (misma regla que el panel de negocio). */
export const METRIC_COMPACT_THRESHOLD = 1_000_000;

const integerFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const compactFormat = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });
const hugeFormat = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumSignificantDigits: 3 });

export interface MetricNumber {
  /** Texto de la tarjeta: abreviado desde un millón. */
  display: string;
  /** Valor exacto, para `title` y lectores de pantalla. */
  exact: string;
  compact: boolean;
}

/** Cifra para una tarjeta: abreviada si es grande y con el valor exacto a mano. */
export const toMetricNumber = (value: number): MetricNumber => {
  const compact = Math.abs(value) >= METRIC_COMPACT_THRESHOLD;
  const format = Math.abs(value) >= 1_000_000_000 ? hugeFormat : compactFormat;
  return { display: compact ? format.format(value) : integerFormat.format(value), exact: integerFormat.format(value), compact };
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
