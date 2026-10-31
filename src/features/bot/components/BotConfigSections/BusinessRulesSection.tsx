import React from 'react';
import type { UseFormRegister, FieldErrors, UseFormWatch, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { BOT_LIMITS } from '../../model/validation';
import { FormField, Textarea, Select, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { CharCounter } from '../CharCounter';
import { botFieldProps } from '../../model/botFields.constants';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';

interface BusinessRulesSectionProps {
  register: UseFormRegister<BotConfigFormValues>;
  errors: FieldErrors<BotConfigFormValues>;
  watch: UseFormWatch<BotConfigFormValues>;
  control: Control<BotConfigFormValues>;
  readOnly?: boolean;
}

const TIMEZONES: readonly { value: string; label: TranslationKey }[] = [
  { value: 'America/Bogota', label: 'botForm.rules.tzBogota' },
  { value: 'America/Mexico_City', label: 'botForm.rules.tzMexico' },
  { value: 'Europe/Madrid', label: 'botForm.rules.tzMadrid' },
];

const DAYS: readonly { value: number; label: TranslationKey; short: TranslationKey }[] = [
  { value: 1, label: 'botForm.rules.days.mon', short: 'botForm.rules.days.monShort' },
  { value: 2, label: 'botForm.rules.days.tue', short: 'botForm.rules.days.tueShort' },
  { value: 3, label: 'botForm.rules.days.wed', short: 'botForm.rules.days.wedShort' },
  { value: 4, label: 'botForm.rules.days.thu', short: 'botForm.rules.days.thuShort' },
  { value: 5, label: 'botForm.rules.days.fri', short: 'botForm.rules.days.friShort' },
  { value: 6, label: 'botForm.rules.days.sat', short: 'botForm.rules.days.satShort' },
  { value: 0, label: 'botForm.rules.days.sun', short: 'botForm.rules.days.sunShort' },
];

const DEFAULT_START_TIME = '08:00';
const DEFAULT_END_TIME = '18:00';

export const BusinessRulesSection: React.FC<BusinessRulesSectionProps> = ({ register, errors, watch, control, readOnly = false }) => {
  const { t } = useTranslation();
  const shippingPolicy = watch('shippingPolicy') || '';
  const returnPolicy = watch('returnPolicy') || '';
  const outsideHoursMessage = watch('outsideHoursMessage') || '';
  const businessHoursEnabled = watch('businessHours.enabled');

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-bold text-[var(--color-text)]">{t('botForm.rules.title')}</h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.rules.desc')}</p>
      </div>

      <div {...botFieldProps('shippingPolicy')}>
        <FormField label={t('botForm.rules.shipping')} error={errors.shippingPolicy?.message} hint={t('botForm.rules.shippingHint')}>
          <Textarea {...register('shippingPolicy')} rows={3} disabled={readOnly} placeholder={t('botForm.rules.shippingPlaceholder')} />
        </FormField>
        <div className="mt-1">
          <CharCounter current={shippingPolicy.length} max={BOT_LIMITS.policyMax} />
        </div>
      </div>

      <div {...botFieldProps('returnPolicy')}>
        <FormField label={t('botForm.rules.returns')} error={errors.returnPolicy?.message} hint={t('botForm.rules.returnsHint')}>
          <Textarea {...register('returnPolicy')} rows={3} disabled={readOnly} placeholder={t('botForm.rules.returnsPlaceholder')} />
        </FormField>
        <div className="mt-1">
          <CharCounter current={returnPolicy.length} max={BOT_LIMITS.policyMax} />
        </div>
      </div>

      <div className="p-4 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)] space-y-4">
        <div {...botFieldProps('businessHours')} className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--color-text)]">{t('botForm.rules.hoursTitle')}</h3>
            <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.rules.hoursDesc')}</p>
          </div>
          <Controller
            name="businessHours.enabled"
            control={control}
            render={({ field }) => <Switch checked={field.value} onChange={field.onChange} disabled={readOnly} aria-label={t('botForm.rules.hoursAria')} />}
          />
        </div>

        <div className={`${RESPONSIVE_GRID.form} pt-2`}>
          <FormField label={t('botForm.rules.timezone')}>
            <Select {...register('businessHours.timezone')} disabled={readOnly}>
              {TIMEZONES.map((zone) => (
                <option key={zone.value} value={zone.value}>
                  {t(zone.label)}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        {businessHoursEnabled && (
          <Controller
            name="businessHours.schedule"
            control={control}
            render={({ field }) => {
              const schedule = field.value ?? [];
              const intervalFor = (day: number) => schedule.find((interval) => interval.dayOfWeek === day);
              const updateDay = (day: number, patch: Partial<{ startTime: string; endTime: string }>) => {
                field.onChange(schedule.map((interval) => (interval.dayOfWeek === day ? { ...interval, ...patch } : interval)));
              };
              const toggleDay = (day: number, checked: boolean) => {
                if (!checked) {
                  field.onChange(schedule.filter((interval) => interval.dayOfWeek !== day));
                  return;
                }
                if (schedule.some((interval) => interval.dayOfWeek === day)) return;
                field.onChange(
                  [...schedule, { dayOfWeek: day, startTime: DEFAULT_START_TIME, endTime: DEFAULT_END_TIME }].sort(
                    (left, right) => left.dayOfWeek - right.dayOfWeek,
                  ),
                );
              };
              const scheduleError = errors.businessHours?.schedule?.root?.message ?? errors.businessHours?.schedule?.message;

              return (
                <fieldset className="space-y-2 border-0 p-0 m-0">
                  <legend className="text-xs font-semibold text-[var(--color-text)]">{t('botForm.rules.scheduleTitle')}</legend>
                  <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.rules.scheduleHint')}</p>
                  <ul className="space-y-1.5">
                    {DAYS.map((day) => {
                      const interval = intervalFor(day.value);
                      const isOpen = Boolean(interval);
                      const scheduleIndex = schedule.findIndex((item) => item.dayOfWeek === day.value);
                      const rowError = scheduleIndex >= 0 ? errors.businessHours?.schedule?.[scheduleIndex]?.endTime?.message : undefined;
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
                            aria-label={t('botForm.rules.startTimeAria', { day: t(day.label) })}
                            className="min-h-[36px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs text-[var(--color-text)] disabled:opacity-50"
                          />
                          <input
                            type="time"
                            value={interval?.endTime ?? ''}
                            onChange={(event) => updateDay(day.value, { endTime: event.target.value })}
                            disabled={readOnly || !isOpen}
                            aria-label={t('botForm.rules.endTimeAria', { day: t(day.short) })}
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
                  {scheduleError && (
                    <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
                      {scheduleError}
                    </p>
                  )}
                </fieldset>
              );
            }}
          />
        )}

        <div {...botFieldProps('outsideHoursMessage')}>
          <FormField label={t('botForm.rules.outside')} error={errors.outsideHoursMessage?.message} hint={t('botForm.rules.outsideHint')}>
            <Textarea {...register('outsideHoursMessage')} rows={2} disabled={readOnly} placeholder={t('botForm.rules.outsidePlaceholder')} />
          </FormField>
          <div className="mt-1">
            <CharCounter current={outsideHoursMessage.length} max={BOT_LIMITS.messageMax} />
          </div>
        </div>
      </div>
    </div>
  );
};
