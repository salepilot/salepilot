import React from 'react';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { DEFAULT_END_TIME, DEFAULT_START_TIME, WEEK_DAYS, type ScheduleInterval } from '../model/schedule.constants';

interface WeeklyScheduleFieldProps {
  schedule: ScheduleInterval[];
  onChange: (schedule: ScheduleInterval[]) => void;
  readOnly?: boolean;
  titleKey: TranslationKey;
  hintKey: TranslationKey;
  startAriaKey: TranslationKey;
  endAriaKey: TranslationKey;
  rowErrorForDay?: (dayOfWeek: number) => string | undefined;
  error?: string | undefined;
}

/** Editor semanal reutilizable para el horario del bot y el del equipo humano. */
export const WeeklyScheduleField: React.FC<WeeklyScheduleFieldProps> = ({
  schedule,
  onChange,
  readOnly = false,
  titleKey,
  hintKey,
  startAriaKey,
  endAriaKey,
  rowErrorForDay,
  error,
}) => {
  const { t } = useTranslation();
  const intervalFor = (day: number) => schedule.find((interval) => interval.dayOfWeek === day);
  const updateDay = (day: number, patch: Partial<Pick<ScheduleInterval, 'startTime' | 'endTime'>>) => {
    onChange(schedule.map((interval) => (interval.dayOfWeek === day ? { ...interval, ...patch } : interval)));
  };
  const toggleDay = (day: number, checked: boolean) => {
    if (!checked) {
      onChange(schedule.filter((interval) => interval.dayOfWeek !== day));
      return;
    }
    if (schedule.some((interval) => interval.dayOfWeek === day)) return;
    onChange(
      [...schedule, { dayOfWeek: day, startTime: DEFAULT_START_TIME, endTime: DEFAULT_END_TIME }].sort(
        (left, right) => left.dayOfWeek - right.dayOfWeek,
      ),
    );
  };

  return (
    <fieldset className="space-y-2 border-0 p-0 m-0">
      <legend className="text-xs font-semibold text-[var(--color-text)]">{t(titleKey)}</legend>
      <p className="text-xs text-[var(--color-text-muted)]">{t(hintKey)}</p>
      <ul className="space-y-1.5">
        {WEEK_DAYS.map((day) => {
          const interval = intervalFor(day.value);
          const isOpen = Boolean(interval);
          const rowError = rowErrorForDay?.(day.value);
          return (
            <li key={day.value} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-xl bg-[var(--color-surface)] px-3 py-2">
              <label className="flex min-w-0 items-center gap-2 text-xs text-[var(--color-text)]">
                <input
                  type="checkbox"
                  checked={isOpen}
                  onChange={(event) => toggleDay(day.value, event.target.checked)}
                  disabled={readOnly}
                  className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
                />
                <span className="truncate">{t(day.label)}</span>
              </label>
              <input
                type="time"
                value={interval?.startTime ?? ''}
                onChange={(event) => updateDay(day.value, { startTime: event.target.value })}
                disabled={readOnly || !isOpen}
                aria-label={t(startAriaKey, { day: t(day.label) })}
                className="min-h-[36px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs text-[var(--color-text)] disabled:opacity-50"
              />
              <input
                type="time"
                value={interval?.endTime ?? ''}
                onChange={(event) => updateDay(day.value, { endTime: event.target.value })}
                disabled={readOnly || !isOpen}
                aria-label={t(endAriaKey, { day: t(day.short) })}
                className="min-h-[36px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs text-[var(--color-text)] disabled:opacity-50"
              />
              {rowError && (
                <p role="alert" className="col-span-full text-xs font-medium text-[var(--color-danger)]">
                  {rowError}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
          {error}
        </p>
      )}
    </fieldset>
  );
};
