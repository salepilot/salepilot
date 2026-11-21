import { z } from 'zod';
import { MAX_RANGE_DAYS } from './dashboard.constants';

const DAY_MS = 86_400_000;
const parse = (date: string): number => new Date(`${date}T00:00:00Z`).getTime();

export const isCalendarDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
};

export const calendarDateSchema = z.string().refine(isCalendarDate);

export const addDays = (date: string, days: number): string => new Date(parse(date) + days * DAY_MS).toISOString().slice(0, 10);

/** Días del rango, ambos extremos incluidos. */
export const rangeLength = (from: string, to: string): number => Math.round((parse(to) - parse(from)) / DAY_MS) + 1;

export type RangeProblem = 'invalid' | 'order' | 'future' | 'tooLong';

/** Primer problema del rango, o `null` si es válido. No llama al API: lo usa el formulario y la lectura de la URL. */
export const rangeProblem = (from: string, to: string, today: string): RangeProblem | null => {
  if (!isCalendarDate(from) || !isCalendarDate(to)) return 'invalid';
  if (from > to) return 'order';
  if (to > today) return 'future';
  if (rangeLength(from, to) > MAX_RANGE_DAYS) return 'tooLong';
  return null;
};

/** Rango de los últimos `days` días que termina hoy. */
export const presetRange = (days: number, today: string): { from: string; to: string } => ({ from: addDays(today, 1 - days), to: today });
