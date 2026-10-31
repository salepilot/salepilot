/**
 * Tiempo del simulador de reservas. La agenda usa America/Bogota, que es UTC-5 todo el año (sin horario de
 * verano), así que basta una resta fija. Los instantes salen siempre con el desfase `-05:00`.
 */
const BOGOTA_OFFSET_MS = -5 * 3600000;
export const MINUTE_MS = 60000;
export const HOUR_MS = 3600000;
export const DAY_MS = 86400000;
const OFFSET_LABEL = '-05:00';

const pad = (value: number): string => String(value).padStart(2, '0');

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** Día ISO 8601: 1 lunes a 7 domingo. */
  weekday: number;
}

export const localParts = (ms: number): LocalParts => {
  const date = new Date(ms + BOGOTA_OFFSET_MS);
  const jsDay = date.getUTCDay();
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    weekday: jsDay === 0 ? 7 : jsDay,
  };
};

/** Fecha de calendario en Bogotá: YYYY-MM-DD. */
export const dateKeyOf = (ms: number): string => {
  const { year, month, day } = localParts(ms);
  return `${year}-${pad(month)}-${pad(day)}`;
};

/** Medianoche de esa fecha de Bogotá, en milisegundos UTC. */
export const dateKeyStart = (key: string): number => {
  const [year, month, day] = key.split('-').map(Number);
  return Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1) - BOGOTA_OFFSET_MS;
};

export const addDaysToKey = (key: string, days: number): string => dateKeyOf(dateKeyStart(key) + days * DAY_MS);

export const weekdayOfKey = (key: string): number => localParts(dateKeyStart(key)).weekday;

/** Minutos desde la medianoche para una hora HH:mm. */
export const clockToMinutes = (clock: string): number => {
  const [hour, minute] = clock.split(':').map(Number);
  return (hour ?? 0) * 60 + (minute ?? 0);
};

export const toBogotaIso = (ms: number): string => {
  const { year, month, day, hour, minute } = localParts(ms);
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00${OFFSET_LABEL}`;
};

/** Mismo instante, `days` días después, a la misma hora local de Bogotá. */
export const addDaysMs = (ms: number, days: number): number => ms + days * DAY_MS;

export const keyRange = (from: string, to: string): string[] => {
  const keys: string[] = [];
  for (let key = from; key <= to && keys.length < 400; key = addDaysToKey(key, 1)) keys.push(key);
  return keys;
};
