import React, { useId } from 'react';
import { Button, Icon, IconButton, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { isoWeekdayName } from '@/shared/commerce/bookingTime';
import { MAX_INTERVALS_PER_DAY, type DayHours } from '../../model/agendaForms';

interface WeeklyHoursEditorProps {
  value: DayHours[];
  onChange: (next: DayHours[]) => void;
  disabled?: boolean;
}

const DEFAULT_INTERVAL = { start: '09:00', end: '17:00' } as const;

/** Siete días, cada uno con cero o más intervalos. Un día sin intervalos está cerrado. */
export const WeeklyHoursEditor: React.FC<WeeklyHoursEditorProps> = ({ value, onChange, disabled = false }) => {
  const { t } = useTranslation();
  const idPrefix = useId();

  const patchDay = (weekday: number, mutate: (day: DayHours) => DayHours) =>
    onChange(value.map((day) => (day.weekday === weekday ? mutate(day) : day)));

  return (
    <ul className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)]">
      {value.map((day) => {
        const dayName = isoWeekdayName(day.weekday);
        const atLimit = day.intervals.length >= MAX_INTERVALS_PER_DAY;
        return (
          <li key={day.weekday} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start">
            <p className="w-28 shrink-0 pt-2 text-sm font-medium capitalize text-[var(--color-text)]">{dayName}</p>
            <div className="min-w-0 flex-1 space-y-2">
              {day.intervals.length === 0 && <p className="pt-2 text-sm text-[var(--color-text-muted)]">{t('bookingsSetup.hours.closed')}</p>}
              {day.intervals.map((interval, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    id={`${idPrefix}-${day.weekday}-${index}-start`}
                    type="time"
                    value={interval.start}
                    disabled={disabled}
                    aria-label={t('bookingsSetup.hours.start', { day: dayName, index: index + 1 })}
                    onChange={(event) =>
                      patchDay(day.weekday, (current) => ({ ...current, intervals: current.intervals.map((item, at) => (at === index ? { ...item, start: event.target.value } : item)) }))
                    }
                  />
                  <span aria-hidden="true" className="h-px w-2 shrink-0 bg-[var(--color-text-muted)]" />
                  <Input
                    id={`${idPrefix}-${day.weekday}-${index}-end`}
                    type="time"
                    value={interval.end}
                    disabled={disabled}
                    aria-label={t('bookingsSetup.hours.end', { day: dayName, index: index + 1 })}
                    onChange={(event) =>
                      patchDay(day.weekday, (current) => ({ ...current, intervals: current.intervals.map((item, at) => (at === index ? { ...item, end: event.target.value } : item)) }))
                    }
                  />
                  {!disabled && (
                    <IconButton
                      variant="ghost"
                      aria-label={t('bookingsSetup.hours.remove', { day: dayName, index: index + 1 })}
                      title={t('bookingsSetup.hours.remove', { day: dayName, index: index + 1 })}
                      icon={<Icon name="X" size={16} />}
                      onClick={() => patchDay(day.weekday, (current) => ({ ...current, intervals: current.intervals.filter((_, at) => at !== index) }))}
                    />
                  )}
                </div>
              ))}
            </div>
            {!disabled && (
              <Button
                variant="outline"
                size="sm"
                disabled={atLimit}
                title={atLimit ? t('bookingsSetup.hours.maxIntervals') : undefined}
                onClick={() => patchDay(day.weekday, (current) => ({ ...current, intervals: [...current.intervals, { ...DEFAULT_INTERVAL }] }))}
              >
                <Icon name="Plus" size={14} />
                <span>{t('bookingsSetup.hours.add')}</span>
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
};
