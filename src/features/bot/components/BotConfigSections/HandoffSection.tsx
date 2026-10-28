import React from 'react';
import type { UseFormRegister, FieldErrors, UseFormWatch, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { BOT_LIMITS } from '../../model/validation';
import { FormField, Input, Textarea, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { CharCounter } from '../CharCounter';
import { TagListField } from '../TagListField';
import { botFieldProps } from '../../model/botFields.constants';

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
    </div>
  );
};
