import React from 'react';
import type { UseFormRegister, FieldErrors, UseFormWatch, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { BOT_LIMITS } from '../../model/validation';
import { FormField, Input } from '@/shared/ui';
import { Shield, Percent } from 'lucide-react';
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
          <Shield size={18} aria-hidden="true" className="text-[var(--color-danger-text)]" />
          <span>{t('botForm.guardrails.title')}</span>
        </h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.guardrails.desc')}</p>
      </div>

      <div {...botFieldProps('maxDiscountPercentage')} className="p-4 bg-[var(--color-danger-bg)] rounded-2xl space-y-4">
        <FormField label={t('botForm.guardrails.discount')} error={errors.maxDiscountPercentage?.message} hint={t('botForm.guardrails.discountHint')}>
          <div className="flex items-center gap-3">
            <div className="relative w-36">
              <Input
                type="number"
                {...register('maxDiscountPercentage', { valueAsNumber: true })}
                disabled={readOnly}
                min={BOT_LIMITS.discountMin}
                max={BOT_LIMITS.discountMax}
                className="pr-8"
              />
              <Percent size={14} aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
            </div>
            {Number.isFinite(maxDiscount) && (
              <span className="text-xs font-semibold text-[var(--color-danger-text)]">{t('botForm.guardrails.discountValue', { value: maxDiscount })}</span>
            )}
          </div>
        </FormField>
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
