import React from 'react';
import type { UseFormRegister, FieldErrors, UseFormWatch, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { BOT_LIMITS } from '../../model/validation';
import { FormField, Input, Textarea, Select, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { CharCounter } from '../CharCounter';
import { TagListField } from '../TagListField';
import { WeeklyScheduleField } from '../WeeklyScheduleField';
import { ScheduleExceptionsField } from '../ScheduleExceptionsField';
import { botFieldProps } from '../../model/botFields.constants';
import { BOT_TIMEZONES, HANDOFF_CHANNELS, type HandoffChannelHours } from '../../model/schedule.constants';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';

interface HandoffSectionProps {
  register: UseFormRegister<BotConfigFormValues>;
  errors: FieldErrors<BotConfigFormValues>;
  watch: UseFormWatch<BotConfigFormValues>;
  control: Control<BotConfigFormValues>;
  readOnly?: boolean;
}

export const HandoffSection: React.FC<HandoffSectionProps> = ({ register, errors, watch, control, readOnly = false }) => {
  const { t } = useTranslation();
  const handoffMessage = watch('handoffMessage') || '';
  const outsideHandoffMessage = watch('outsideHandoffMessage') || '';
  const handoffHoursEnabled = watch('handoffHours.enabled');
  const defaultTimezone = watch('handoffHours.timezone');

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-bold text-[var(--color-text)]">{t('botForm.handoff.title')}</h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.handoff.desc')}</p>
      </div>

      <div className="p-4 bg-[var(--color-primary-light)] rounded-2xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--color-text)]">{t('botForm.handoff.autoTitle')}</h3>
            <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.handoff.autoDesc')}</p>
          </div>
          <Controller
            name="autoHandoffEnabled"
            control={control}
            render={({ field }) => <Switch checked={field.value} onChange={field.onChange} disabled={readOnly} aria-label={t('botForm.handoff.autoAria')} />}
          />
        </div>

        <div {...botFieldProps('maxUnansweredMessages')}>
          <FormField label={t('botForm.handoff.retries')} error={errors.maxUnansweredMessages?.message} hint={t('botForm.handoff.retriesHint')}>
            <Input
              type="number"
              {...register('maxUnansweredMessages', { valueAsNumber: true })}
              disabled={readOnly}
              min={BOT_LIMITS.retriesMin}
              max={BOT_LIMITS.retriesMax}
              className="w-32"
            />
          </FormField>
        </div>
      </div>

      <Controller
        name="handoffTriggers"
        control={control}
        render={({ field }) => (
          <div {...botFieldProps('handoffTriggers')}>
            <FormField label={t('botForm.handoff.triggers')} error={errors.handoffTriggers?.message} hint={t('botForm.handoff.triggersHint')}>
              <TagListField
                values={field.value}
                onChange={field.onChange}
                placeholder={t('botForm.handoff.triggerPlaceholder')}
                inputLabel={t('botForm.handoff.triggers')}
                readOnly={readOnly}
              />
            </FormField>
          </div>
        )}
      />

      <div {...botFieldProps('handoffMessage')}>
        <FormField label={t('botForm.handoff.message')} error={errors.handoffMessage?.message} hint={t('botForm.handoff.messageHint')}>
          <Textarea {...register('handoffMessage')} rows={2} disabled={readOnly} placeholder={t('botForm.handoff.messagePlaceholder')} />
        </FormField>
        <div className="mt-1">
          <CharCounter current={handoffMessage.length} max={BOT_LIMITS.messageMax} />
        </div>
      </div>

      <div {...botFieldProps('handoffHours')} className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--color-text)]">{t('botForm.handoff.hoursTitle')}</h3>
            <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.handoff.hoursDesc')}</p>
          </div>
          <Controller
            name="handoffHours.enabled"
            control={control}
            render={({ field }) => (
              <Switch
                checked={field.value}
                onChange={field.onChange}
                disabled={readOnly}
                aria-label={t('botForm.handoff.hoursAria')}
              />
            )}
          />
        </div>

        {handoffHoursEnabled ? (
          <>
            <div className={RESPONSIVE_GRID.form}>
              <FormField label={t('botForm.handoff.timezone')}>
                <Select {...register('handoffHours.timezone')} disabled={readOnly}>
                  {BOT_TIMEZONES.map((zone) => (
                    <option key={zone.value} value={zone.value}>
                      {t(zone.label)}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            <Controller
              name="handoffHours.schedule"
              control={control}
              render={({ field }) => {
                const schedule = field.value ?? [];
                const scheduleError = errors.handoffHours?.schedule?.root?.message ?? errors.handoffHours?.schedule?.message;
                return (
                  <WeeklyScheduleField
                    schedule={schedule}
                    onChange={field.onChange}
                    readOnly={readOnly}
                    titleKey="botForm.handoff.scheduleTitle"
                    hintKey="botForm.handoff.scheduleHint"
                    startAriaKey="botForm.handoff.startTimeAria"
                    endAriaKey="botForm.handoff.endTimeAria"
                    error={scheduleError}
                    rowErrorForDay={(day) => {
                      const index = schedule.findIndex((interval) => interval.dayOfWeek === day);
                      return index >= 0 ? errors.handoffHours?.schedule?.[index]?.endTime?.message : undefined;
                    }}
                  />
                );
              }}
            />

            <Controller
              name="handoffHours.exceptions"
              control={control}
              render={({ field }) => (
                <ScheduleExceptionsField
                  exceptions={field.value ?? []}
                  onChange={field.onChange}
                  readOnly={readOnly}
                  titleKey="botForm.handoff.exceptionsTitle"
                  hintKey="botForm.handoff.exceptionsHint"
                  error={errors.handoffHours?.exceptions?.root?.message ?? errors.handoffHours?.exceptions?.message}
                  rowErrorForIndex={(index) => {
                    const row = errors.handoffHours?.exceptions?.[index];
                    return row?.date?.message ?? row?.startTime?.message ?? row?.endTime?.message;
                  }}
                />
              )}
            />

            <Controller
              name="handoffHours.channels"
              control={control}
              render={({ field }) => {
                const channels = field.value ?? [];
                const replaceChannel = (next: HandoffChannelHours) => {
                  field.onChange([...channels.filter((item) => item.channel !== next.channel), next]);
                };
                const updateChannel = (channel: HandoffChannelHours['channel'], patch: Partial<HandoffChannelHours>) => {
                  field.onChange(channels.map((item) => (item.channel === channel ? { ...item, ...patch } : item)));
                };

                return (
                  <fieldset className="space-y-2 border-0 p-0 m-0 pt-2">
                    <legend className="text-xs font-semibold text-[var(--color-text)]">{t('botForm.handoff.channelHoursTitle')}</legend>
                    <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.handoff.channelHoursHint')}</p>
                    {HANDOFF_CHANNELS.map(({ value: channel, label }) => {
                      const index = channels.findIndex((item) => item.channel === channel);
                      const override = index >= 0 ? channels[index] : undefined;
                      const enabled = override?.enabled ?? false;
                      const channelErrors = index >= 0 ? errors.handoffHours?.channels?.[index] : undefined;
                      return (
                        <div key={channel} className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
                          <Switch
                            checked={enabled}
                            onChange={(event) => {
                              if (event.target.checked) {
                                replaceChannel(
                                  override
                                    ? { ...override, enabled: true }
                                    : { channel, enabled: true, timezone: defaultTimezone, schedule: [], exceptions: [] },
                                );
                              } else {
                                updateChannel(channel, { enabled: false });
                              }
                            }}
                            disabled={readOnly}
                            label={t('botForm.handoff.channelOwnHours', { channel: t(label) })}
                            description={t('botForm.handoff.channelOwnHoursHint')}
                          />
                          {enabled && override && (
                            <>
                              <Select
                                value={override.timezone}
                                onChange={(event) => updateChannel(channel, { timezone: event.target.value })}
                                disabled={readOnly}
                                aria-label={t('botForm.handoff.channelTimezone', { channel: t(label) })}
                              >
                                {BOT_TIMEZONES.map((zone) => (
                                  <option key={zone.value} value={zone.value}>
                                    {t(zone.label)}
                                  </option>
                                ))}
                              </Select>
                              <WeeklyScheduleField
                                schedule={override.schedule}
                                onChange={(schedule) => updateChannel(channel, { schedule })}
                                readOnly={readOnly}
                                titleKey="botForm.handoff.scheduleTitle"
                                hintKey="botForm.handoff.channelScheduleHint"
                                startAriaKey="botForm.handoff.startTimeAria"
                                endAriaKey="botForm.handoff.endTimeAria"
                                error={channelErrors?.schedule?.root?.message ?? channelErrors?.schedule?.message}
                                rowErrorForDay={(day) => {
                                  const scheduleIndex = override.schedule.findIndex((interval) => interval.dayOfWeek === day);
                                  return scheduleIndex >= 0 ? channelErrors?.schedule?.[scheduleIndex]?.endTime?.message : undefined;
                                }}
                              />
                              <ScheduleExceptionsField
                                exceptions={override.exceptions}
                                onChange={(exceptions) => updateChannel(channel, { exceptions })}
                                readOnly={readOnly}
                                titleKey="botForm.handoff.exceptionsTitle"
                                hintKey="botForm.handoff.channelExceptionsHint"
                                error={channelErrors?.exceptions?.root?.message ?? channelErrors?.exceptions?.message}
                                rowErrorForIndex={(exceptionIndex) => {
                                  const row = channelErrors?.exceptions?.[exceptionIndex];
                                  return row?.date?.message ?? row?.startTime?.message ?? row?.endTime?.message;
                                }}
                              />
                            </>
                          )}
                        </div>
                      );
                    })}
                  </fieldset>
                );
              }}
            />

            <div {...botFieldProps('outsideHandoffMessage')}>
              <FormField
                label={t('botForm.handoff.outsideMessage')}
                error={errors.outsideHandoffMessage?.message}
                hint={t('botForm.handoff.outsideMessageHint')}
              >
                <Textarea
                  {...register('outsideHandoffMessage')}
                  rows={2}
                  disabled={readOnly}
                  placeholder={t('botForm.handoff.outsidePlaceholder')}
                />
              </FormField>
              <div className="mt-1">
                <CharCounter current={outsideHandoffMessage.length} max={BOT_LIMITS.messageMax} />
              </div>
            </div>

            <Controller
              name="callbackEnabled"
              control={control}
              render={({ field }) => (
                <Switch
                  checked={field.value}
                  onChange={field.onChange}
                  disabled={readOnly}
                  label={t('botForm.handoff.callbackTitle')}
                  description={t('botForm.handoff.callbackDesc')}
                />
              )}
            />
          </>
        ) : (
          <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.handoff.hoursOffHint')}</p>
        )}
      </div>
    </div>
  );
};
