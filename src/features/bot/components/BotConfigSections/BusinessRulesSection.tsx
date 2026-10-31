import React from 'react';
import type { UseFormRegister, FieldErrors, UseFormWatch, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { BOT_LIMITS } from '../../model/validation';
import { FormField, Textarea, Select, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { CharCounter } from '../CharCounter';
import { WeeklyScheduleField } from '../WeeklyScheduleField';
import { ScheduleExceptionsField } from '../ScheduleExceptionsField';
import { botFieldProps } from '../../model/botFields.constants';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { BOT_TIMEZONES } from '../../model/schedule.constants';

interface BusinessRulesSectionProps {
  register: UseFormRegister<BotConfigFormValues>;
  errors: FieldErrors<BotConfigFormValues>;
  watch: UseFormWatch<BotConfigFormValues>;
  control: Control<BotConfigFormValues>;
  readOnly?: boolean;
}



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
              {BOT_TIMEZONES.map((zone) => (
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
              const scheduleError = errors.businessHours?.schedule?.root?.message ?? errors.businessHours?.schedule?.message;
              return (
                <WeeklyScheduleField
                  schedule={schedule}
                  onChange={field.onChange}
                  readOnly={readOnly}
                  titleKey="botForm.rules.scheduleTitle"
                  hintKey="botForm.rules.scheduleHint"
                  startAriaKey="botForm.rules.startTimeAria"
                  endAriaKey="botForm.rules.endTimeAria"
                  error={scheduleError}
                  rowErrorForDay={(day) => {
                    const index = schedule.findIndex((interval) => interval.dayOfWeek === day);
                    return index >= 0 ? errors.businessHours?.schedule?.[index]?.endTime?.message : undefined;
                  }}
                />
              );
            }}
          />
        )}

        {businessHoursEnabled && (
          <Controller
            name="businessHours.exceptions"
            control={control}
            render={({ field }) => (
              <ScheduleExceptionsField
                exceptions={field.value ?? []}
                onChange={field.onChange}
                readOnly={readOnly}
                titleKey="botForm.rules.exceptionsTitle"
                hintKey="botForm.rules.exceptionsHint"
                error={errors.businessHours?.exceptions?.root?.message ?? errors.businessHours?.exceptions?.message}
                rowErrorForIndex={(index) => {
                  const row = errors.businessHours?.exceptions?.[index];
                  return row?.date?.message ?? row?.startTime?.message ?? row?.endTime?.message;
                }}
              />
            )}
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
