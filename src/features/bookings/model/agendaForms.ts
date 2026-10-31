import type { components } from '@/shared/api';

type Schemas = components['schemas'];

export type DayHours = Schemas['BookingDayHours'];
export type ClosureInput = Schemas['BookingClosureInput'];

export const MAX_INTERVALS_PER_DAY = 6;
export const WEEKDAYS: readonly number[] = [1, 2, 3, 4, 5, 6, 7];
const MINUTES_PER_HOUR = 60;

const toMinutes = (clock: string): number => {
  const [hour = 0, minute = 0] = clock.split(':').map(Number);
  return hour * MINUTES_PER_HOUR + minute;
};

export type HoursIssue = { kind: 'order' | 'overlap'; weekday: number };

/** Reglas que el servidor también aplica: cada intervalo termina después de empezar y no se solapan. */
export const validateWeeklyHours = (days: readonly DayHours[]): HoursIssue | null => {
  for (const day of days) {
    if (day.intervals.some((interval) => interval.start === '' || interval.end === '' || toMinutes(interval.start) >= toMinutes(interval.end))) {
      return { kind: 'order', weekday: day.weekday };
    }
    const sorted = [...day.intervals].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
    if (sorted.some((current, index) => index > 0 && toMinutes(sorted[index - 1]?.end ?? '00:00') > toMinutes(current.start))) {
      return { kind: 'overlap', weekday: day.weekday };
    }
  }
  return null;
};

export type ClosuresIssue = { kind: 'dates' | 'order'; index: number };

export const validateClosures = (closures: readonly ClosureInput[]): ClosuresIssue | null => {
  for (const [index, closure] of closures.entries()) {
    if (closure.startDate === '' || closure.endDate === '') return { kind: 'dates', index: index + 1 };
    if (closure.startDate > closure.endDate) return { kind: 'order', index: index + 1 };
  }
  return null;
};

/** Un día de la semana sin intervalos es un día cerrado. */
export const emptyWeek = (): DayHours[] => WEEKDAYS.map((weekday) => ({ weekday, intervals: [] }));

export const cloneWeek = (days: readonly DayHours[]): DayHours[] =>
  days.map((day) => ({ weekday: day.weekday, intervals: day.intervals.map((interval) => ({ ...interval })) }));

export const cloneClosures = (closures: readonly ClosureInput[]): ClosureInput[] =>
  closures.map(({ startDate, endDate, reason }) => ({ startDate, endDate, reason }));
