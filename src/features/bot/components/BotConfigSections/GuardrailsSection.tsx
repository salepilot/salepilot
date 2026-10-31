import React from 'react';
import type { UseFormRegister, FieldErrors, UseFormWatch, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { BOT_LIMITS } from '../../model/validation';
import { FormField, Input, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { TagListField } from '../TagListField';
import { botFieldProps } from '../../model/botFields.constants';

interface GuardrailsSectionProps {
  register: UseFormRegister<BotConfigFormValues>;
  errors: FieldErrors<BotConfigFormValues>;
  watch: UseFormWatch<BotConfigFormValues>;
  control: Control<BotConfigFormValues>;
  readOnly?: boolean;
}

export const GuardrailsSection: React.FC<GuardrailsSectionProps> = ({ register, errors, watch, control, readOnly = false }) => {
  const { t } = useTranslation();
  const maxDiscount = watch('maxDiscountPercentage');

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
          <Icon name="Shield" size={18} className="text-[var(--color-danger-text)]" />
          <span>{t('botForm.guardrails.title')}</span>
        </h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.guardrails.desc')}</p>
      </div>

      <div {...botFieldProps('maxDiscountPercentage')} className="p-4 bg-[var(--color-danger-bg)] rounded-2xl space-y-4">
        <FormField label={t('botForm.guardrails.discount')} error={errors.maxDiscountPercentage?.message} hint={t('botForm.guardrails.discountHint')}>
          <Input
            type="number"
            {...register('maxDiscountPercentage', { valueAsNumber: true })}
            disabled={readOnly}
            min={BOT_LIMITS.discountMin}
            max={BOT_LIMITS.discountMax}
            className="w-36"
            endIcon={<Icon name="Percent" size={14} />}
          />
        </FormField>
        {Number.isFinite(maxDiscount) && (
          <p className="text-xs font-semibold text-[var(--color-danger-text)]">{t('botForm.guardrails.discountValue', { value: maxDiscount })}</p>
        )}
      </div>

      <Controller
        name="forbiddenTopics"
        control={control}
        render={({ field }) => (
          <div {...botFieldProps('forbiddenTopics')}>
          <FormField label={t('botForm.guardrails.topics')} error={errors.forbiddenTopics?.message} hint={t('botForm.guardrails.topicsHint')}>
            <TagListField
              values={field.value}
              onChange={field.onChange}
              placeholder={t('botForm.guardrails.topicPlaceholder')}
              addLabel={t('botForm.guardrails.addTopic')}
              inputLabel={t('botForm.guardrails.topics')}
              emptyText={t('botForm.guardrails.topicsEmpty')}
              readOnly={readOnly}
            />
          </FormField>
          </div>
        )}
      />
    </div>
  );
};
