import { LOCALE, TIME_ZONE, CURRENCY } from './format.constants';
import { t } from './i18n';

/**
 * Helper de formateo de moneda en Pesos Colombianos (COP) sin decimales.
 * Según especificación CLAUDE.md: maximumFractionDigits: 0, America/Bogota.
 */
export function formatCurrencyCOP(amount: number): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: CURRENCY,
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(amount);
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
