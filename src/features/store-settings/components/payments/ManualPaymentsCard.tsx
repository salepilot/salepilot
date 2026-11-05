import React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Card, ErrorState, FormField, Icon, Input, Switch, Textarea } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useSaveManualPayments, type StoreManualPayments } from '../../api/useStorePayments';
import { MANUAL_TEXT_MAX, manualFormSchema, toManualFormValues, type ManualFormValues } from '../../model/paymentForms';

interface ManualPaymentsCardProps {
  manual: StoreManualPayments;
  canEdit: boolean;
}

/** Transferencia y contra entrega: datos del negocio (no secretos) que se muestran al cliente en el checkout. */
export const ManualPaymentsCard: React.FC<ManualPaymentsCardProps> = ({ manual, canEdit }) => {
  const { t } = useTranslation();
  const titleId = React.useId();
  const save = useSaveManualPayments();
  const [saved, setSaved] = React.useState(false);
  const { register, handleSubmit, control, reset, formState } = useForm<ManualFormValues>({
    resolver: zodResolver(manualFormSchema()),
    defaultValues: toManualFormValues(manual),
  });
  const { errors, isDirty } = formState;
  const transferEnabled = useWatch({ control, name: 'bankTransfer.isEnabled' });
  const codEnabled = useWatch({ control, name: 'cashOnDelivery.isEnabled' });

  const submit = handleSubmit(async (values) => {
    setSaved(false);
    try {
      const result = await save.mutateAsync(values);
      reset(toManualFormValues(result.manualMethods));
      setSaved(true);
    } catch {
      // El error queda en save.error y se muestra abajo.
    }
  });

  return (
    <Card role="group" aria-labelledby={titleId} className="p-5 space-y-5">
      <div className="flex items-start gap-3">
        <span className="p-2 rounded-lg bg-[var(--color-primary-light)] text-[var(--color-primary)] shrink-0">
          <Icon name="Landmark" size={20} />
        </span>
        <div className="min-w-0 space-y-1">
          <h3 id={titleId} className="text-base font-bold text-[var(--color-text)]">
            {t('storeSettings.payments.manual.title')}
          </h3>
          <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.payments.manual.description')}</p>
        </div>
      </div>

      <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
        <fieldset disabled={!canEdit} className="space-y-4 min-w-0">
          <Switch
            label={t('storeSettings.payments.manual.transfer')}
            description={t('storeSettings.payments.manual.transferHint')}
            {...register('bankTransfer.isEnabled')}
          />
          {transferEnabled && (
            <div className="space-y-4 pl-0 sm:pl-4">
              <div className={RESPONSIVE_GRID.form}>
                <FormField label={t('storeSettings.payments.manual.bankName')} error={errors.bankTransfer?.bankName?.message} required>
                  <Input maxLength={MANUAL_TEXT_MAX.bankName} autoComplete="off" {...register('bankTransfer.bankName')} />
                </FormField>
                <FormField label={t('storeSettings.payments.manual.accountNumber')} error={errors.bankTransfer?.accountNumber?.message} required>
                  <Input maxLength={MANUAL_TEXT_MAX.accountNumber} inputMode="numeric" autoComplete="off" {...register('bankTransfer.accountNumber')} />
                </FormField>
                <FormField label={t('storeSettings.payments.manual.holderName')} error={errors.bankTransfer?.holderName?.message} required>
                  <Input maxLength={MANUAL_TEXT_MAX.holderName} autoComplete="off" {...register('bankTransfer.holderName')} />
                </FormField>
              </div>
              <FormField label={t('storeSettings.payments.manual.instructions')} error={errors.bankTransfer?.instructions?.message}>
                <Textarea rows={3} maxLength={MANUAL_TEXT_MAX.instructions} {...register('bankTransfer.instructions')} />
              </FormField>
            </div>
          )}

          <Switch
            label={t('storeSettings.payments.manual.cod')}
            description={t('storeSettings.payments.manual.codHint')}
            {...register('cashOnDelivery.isEnabled')}
          />
          {codEnabled && (
            <div className="sm:pl-4">
              <FormField label={t('storeSettings.payments.manual.instructions')} error={errors.cashOnDelivery?.instructions?.message}>
                <Textarea rows={3} maxLength={MANUAL_TEXT_MAX.instructions} {...register('cashOnDelivery.instructions')} />
              </FormField>
            </div>
          )}
        </fieldset>

        {save.error && (
          <ErrorState
            title={t('storeSettings.payments.manual.saveError')}
            message={t('storeSettings.payments.manual.saveErrorMessage')}
            error={save.error}
          />
        )}
        {saved && !isDirty && (
          <p role="status" className="text-sm font-medium text-[var(--color-success-text)]">
            {t('storeSettings.payments.manual.saved')}
          </p>
        )}

        {canEdit && (
          <div className="flex justify-end pt-2 border-t border-[var(--color-border)]">
            <Button type="submit" variant="primary" isLoading={save.isPending} disabled={!isDirty}>
              <Icon name="Save" size={14} />
              <span>{t('storeSettings.payments.manual.save')}</span>
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
};
