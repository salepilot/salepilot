/**
 * Helper de formateo de moneda en Pesos Colombianos (COP) sin decimales.
 * Según especificación CLAUDE.md: maximumFractionDigits: 0, America/Bogota.
 */
export function formatCurrencyCOP(amount: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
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
  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: 'America/Bogota',
    dateStyle: 'medium',
    timeStyle: 'short',
    ...options,
  };
  return new Intl.DateTimeFormat('es-CO', defaultOptions).format(d);
}

/**
 * Helper de fecha simple (sin hora).
 */
export function formatDate(
  date: Date | string | number,
  options?: Intl.DateTimeFormatOptions
): string {
  const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    dateStyle: 'medium',
    ...options,
  }).format(d);
}

/**
 * Helper de tiempo relativo (ej. "hace 5 min").
 */
export function formatRelativeTime(date: Date | string | number): string {
  const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - d.getTime()) / 1000);

  const rtf = new Intl.RelativeTimeFormat('es-CO', { numeric: 'auto' });

  if (Math.abs(diffInSeconds) < 60) return 'ahora';
  
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (Math.abs(diffInMinutes) < 60) return rtf.format(-diffInMinutes, 'minute');
  
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (Math.abs(diffInHours) < 24) return rtf.format(-diffInHours, 'hour');
  
  const diffInDays = Math.floor(diffInHours / 24);
  if (Math.abs(diffInDays) < 7) return rtf.format(-diffInDays, 'day');

  return formatDate(d);
}

/**
 * Helper de plurales en español (es-CO) usando Intl.PluralRules.
 */
export function formatPlural(
  count: number,
  singular: string,
  plural: string
): string {
  const pr = new Intl.PluralRules('es-CO');
  const rule = pr.select(count);
  return rule === 'one' ? `${count} ${singular}` : `${count} ${plural}`;
}

/**
 * Helper de número general con separadores colombianos (puntos de miles).
 */
export function formatNumber(amount: number): string {
  return new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0,
  }).format(amount);
}
