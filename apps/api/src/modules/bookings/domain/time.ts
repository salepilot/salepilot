/**
 * Tiempo de la agenda. America/Bogota es UTC-5 todo el año (sin horario de verano), así que basta un desfase fijo. Las
 * fechas de calendario van como `YYYY-MM-DD` y los instantes salen con el desfase `-05:00`.
 */
const OFFSET_MS = -5 * 3_600_000;
export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

const pad = (value: number): string => String(value).padStart(2, '0');
const local = (ms: number): Date => new Date(ms + OFFSET_MS);

export const dateKeyOf = (ms: number): string => {
  const date = local(ms);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

/** Medianoche de esa fecha en Bogotá, en milisegundos UTC. */
export const dateKeyStart = (key: string): number => Date.parse(`${key}T00:00:00-05:00`);

/** Fecha de calendario real (rechaza `2026-02-30`). */
export const isDateKey = (key: string): boolean => {
  const start = dateKeyStart(key);
  return !Number.isNaN(start) && dateKeyOf(start) === key;
};

/** Día ISO 8601: 1 lunes a 7 domingo. */
export const weekdayOf = (ms: number): number => local(ms).getUTCDay() || 7;

export const minuteOfDay = (ms: number): number => local(ms).getUTCHours() * 60 + local(ms).getUTCMinutes();

export const clockToMinutes = (clock: string): number => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

export const toBogotaIso = (ms: number): string => {
  const date = local(ms);
  return `${dateKeyOf(ms)}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}-05:00`;
};

export const keyRange = (from: string, to: string, max: number): string[] => {
  const keys: string[] = [];
  for (let ms = dateKeyStart(from); ms <= dateKeyStart(to) && keys.length < max; ms += DAY_MS) keys.push(dateKeyOf(ms));
  return keys;
};

/** Medianoche (Bogotá) del primer día del mes en curso. */
export const monthStart = (now: Date): Date => new Date(dateKeyStart(`${dateKeyOf(now.getTime()).slice(0, 7)}-01`));

const longFormat = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'full', timeStyle: 'short' });
export const formatWhen = (at: Date): string => longFormat.format(at);
