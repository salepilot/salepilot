import React, { useId, useState } from 'react';
import { Button, FormField, Icon, IconButton, Input } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { ScheduleException } from '../model/schedule.constants';

interface ScheduleExceptionsFieldProps {
  exceptions: ScheduleException[];
  onChange: (exceptions: ScheduleException[]) => void;
  readOnly?: boolean;
  titleKey: TranslationKey;
  hintKey: TranslationKey;
  /** Error de la lista completa (por ejemplo, fecha duplicada). */
  error?: string | undefined;
  rowErrorForIndex?: (index: number) => string | undefined;
}

const DEFAULT_START_TIME = '09:00';
const DEFAULT_END_TIME = '13:00';

/** Feriados y cierres puntuales: tienen prioridad sobre el horario semanal. */
export const ScheduleExceptionsField: React.FC<ScheduleExceptionsFieldProps> = ({
  exceptions,
  onChange,
  readOnly = false,
  titleKey,
  hintKey,
  error,
  rowErrorForIndex,
}) => {
  const { t } = useTranslation();
  const dateId = useId();
  const labelId = useId();
  const [date, setDate] = useState('');
  const [label, setLabel] = useState('');
  const [closed, setClosed] = useState(true);
  const [startTime, setStartTime] = useState(DEFAULT_START_TIME);
  const [endTime, setEndTime] = useState(DEFAULT_END_TIME);

  const add = () => {
    if (!date) return;
    onChange(
      [...exceptions, {
        id: `exc_${date}_${Date.now()}`,
        date,
        closed,
        startTime: closed ? null : startTime,
        endTime: closed ? null : endTime,
        label: label.trim() || null,
      }].sort((left, right) => left.date.localeCompare(right.date)),
    );
    setDate('');
    setLabel('');
    setClosed(true);
    setStartTime(DEFAULT_START_TIME);
    setEndTime(DEFAULT_END_TIME);
  };

  return (
    <div className="space-y-2">
      <div>
        <h4 className="text-xs font-semibold text-[var(--color-text)]">{t(titleKey)}</h4>
        <p className="text-xs text-[var(--color-text-muted)]">{t(hintKey)}</p>
      </div>

      <ul className="space-y-1.5">
        {exceptions.map((exception, index) => {
          const rowError = rowErrorForIndex?.(index);
          return (
            <li key={exception.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-[var(--color-text)]">{exception.date}</span>
                  {exception.label && <span className="truncate text-[var(--color-text-muted)]">{exception.label}</span>}
                  <span className="rounded-md bg-[var(--color-surface-subtle)] px-1.5 py-0.5 text-[var(--color-text-muted)]">
                    {exception.closed
                      ? t('botForm.exceptions.closedLabel')
                      : `${exception.startTime ?? ''}–${exception.endTime ?? ''}`}
                  </span>
                </div>
                {!readOnly && (
                  <IconButton
                    variant="ghost"
                    onClick={() => onChange(exceptions.filter((item) => item.id !== exception.id))}
                    aria-label={t('botForm.exceptions.removeAria', { date: exception.date })}
                    title={t('botForm.exceptions.removeAria', { date: exception.date })}
                  >
                    <Icon name="Trash2" size={15} />
                  </IconButton>
                )}
              </div>
              {rowError && (
                <p role="alert" className="mt-1 text-xs font-medium text-[var(--color-danger)]">
                  {rowError}
                </p>
              )}
            </li>
          );
        })}
        {exceptions.length === 0 && <li className="text-xs text-[var(--color-text-muted)]">{t('botForm.exceptions.empty')}</li>}
      </ul>

      {!readOnly && (
        <div className="space-y-2 rounded-xl border border-dashed border-[var(--color-border)] p-3">
          <div className={RESPONSIVE_GRID.form}>
            <FormField label={t('botForm.exceptions.date')} htmlFor={dateId}>
              <Input id={dateId} type="date" value={date} onChange={(event) => setDate(event.target.value)} className="text-xs" />
            </FormField>
            <FormField label={t('botForm.exceptions.label')} htmlFor={labelId}>
              <Input
                id={labelId}
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder={t('botForm.exceptions.labelPlaceholder')}
                className="text-xs"
              />
            </FormField>
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={closed}
              onChange={(event) => setClosed(event.target.checked)}
              className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
            />
            {t('botForm.exceptions.closed')}
          </label>
          {!closed && (
            <div className="grid grid-cols-2 gap-2">
              <FormField label={t('botForm.exceptions.start')}>
                <Input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} className="text-xs" />
              </FormField>
              <FormField label={t('botForm.exceptions.end')}>
                <Input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} className="text-xs" />
              </FormField>
            </div>
          )}
          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={add} disabled={!date} className="gap-1 text-xs">
              <Icon name="Plus" size={14} />
              <span>{t('botForm.exceptions.add')}</span>
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
          {error}
        </p>
      )}
    </div>
  );
};
