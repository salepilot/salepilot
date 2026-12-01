import { LOCALE, TIME_ZONE } from '@/shared/i18n/format.constants';

/**
 * Fechas de las reservas. El servidor entrega instantes con desfase y fechas de calendario en America/Bogota;
 * el front solo las muestra y las agrupa por día, nunca calcula disponibilidad.
 */
const DAY_KEY_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const TIME_FORMAT = new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' });
const HOUR_FORMAT = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', hour: 'numeric' });
const HOUR_PARTS_FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
const LONG_FORMAT = new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
const DAY_LONG_FORMAT = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const DAY_SHORT_FORMAT = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'short' });
const DAY_NUMBER_FORMAT = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', day: 'numeric' });
const MONTH_DAY_FORMAT = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'short' });

const NOON_UTC = 'T12:00:00Z';
const WEEK_DAYS = 7;

/** Fecha de calendario (YYYY-MM-DD) en Bogotá de un instante. */
export const dateKeyOf = (value: string | number | Date): string => DAY_KEY_FORMAT.format(new Date(value));

/** Una fecha de calendario real en formato YYYY-MM-DD; evita que una URL con 2026-99-99 rompa el calendario. */
export const isDateKey = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year = 0, month = 0, day = 0] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

export const todayKey = (): string => dateKeyOf(Date.now());

export const addDaysToKey = (key: string, days: number): string => {
  const [year = 1970, month = 1, day = 1] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};

/** Los 7 días de la semana que empieza en `startKey`. */
export const weekKeys = (startKey: string): string[] => Array.from({ length: WEEK_DAYS }, (_, index) => addDaysToKey(startKey, index));

const atNoon = (key: string): Date => new Date(`${key}${NOON_UTC}`);

export const formatTime = (iso: string): string => TIME_FORMAT.format(new Date(iso));
/** Hora local de una reserva, expresada como minutos desde la medianoche en Bogotá. */
export const minutesOfDay = (iso: string): number => {
  const parts = HOUR_PARTS_FORMAT.formatToParts(new Date(iso));
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
};
/** Etiqueta localizada de una hora del día (0 a 23), sin conversión por zona horaria. */
export const formatHour = (hour: number): string => HOUR_FORMAT.format(new Date(Date.UTC(2000, 0, 1, hour)));
/** «martes, 3 de noviembre, 3:00 p. m.» */
/** Solo la primera letra en mayúscula: `capitalize` de CSS escribía «De» y «A. M.» en cada palabra. */
const sentenceCase = (text: string): string => `${text.charAt(0).toLocaleUpperCase(LOCALE)}${text.slice(1)}`;
export const formatWhen = (iso: string): string => sentenceCase(LONG_FORMAT.format(new Date(iso)));
export const formatDayLong = (key: string): string => DAY_LONG_FORMAT.format(atNoon(key));
export const formatWeekday = (key: string): string => DAY_SHORT_FORMAT.format(atNoon(key));
export const formatDayNumber = (key: string): string => DAY_NUMBER_FORMAT.format(atNoon(key));
export const formatMonthDay = (key: string): string => MONTH_DAY_FORMAT.format(atNoon(key));

const WEEKDAY_NAME_FORMAT = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'long' });
/** Un lunes cualquiera: sirve de base para nombrar los días ISO (1 lunes a 7 domingo). */
const MONDAY_KEY = '2024-01-01';

/** Nombre del día ISO («lunes»). */
export const isoWeekdayName = (weekday: number): string => WEEKDAY_NAME_FORMAT.format(atNoon(addDaysToKey(MONDAY_KEY, weekday - 1)));

/** Lunes de la semana (ISO) a la que pertenece la fecha de calendario. */
export const startOfWeekKey = (key: string): string => {
  const weekday = atNoon(key).getUTCDay();
  return addDaysToKey(key, -((weekday + 6) % WEEK_DAYS));
};
