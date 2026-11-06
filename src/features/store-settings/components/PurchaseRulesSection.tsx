import React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertBanner, Button, Card, ErrorState, FormField, Icon, Input, Skeleton, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { usePurchaseRules, useSavePurchaseRules, type StorePurchaseRules } from '../api/usePurchaseRules';
import {
  purchaseRulesFormSchema,
  toPurchaseRules,
  toPurchaseRulesFormValues,
  type PurchaseRulesFormValues,
} from '../model/purchaseRulesForm';

interface PurchaseRulesFormProps {
  rules: StorePurchaseRules;
  canEdit: boolean;
}

const PurchaseRulesForm: React.FC<PurchaseRulesFormProps> = ({ rules, canEdit }) => {
  const { t } = useTranslation();
  const save = useSavePurchaseRules();
  const [saved, setSaved] = React.useState(false);
  const { register, handleSubmit, control, reset, formState } = useForm<PurchaseRulesFormValues>({
    resolver: zodResolver(purchaseRulesFormSchema()),
    defaultValues: toPurchaseRulesFormValues(rules),
  });
  const { errors, isDirty } = formState;
  const freeEnabled = useWatch({ control, name: 'freeShippingEnabled' });
  const minimumEnabled = useWatch({ control, name: 'minimumEnabled' });

  const submit = handleSubmit(async (values) => {
    setSaved(false);
    try {
      const result = await save.mutateAsync(toPurchaseRules(values));
      reset(toPurchaseRulesFormValues(result));
      setSaved(true);
    } catch {
      // El error queda en save.error y se muestra abajo.
    }
  });

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
      <fieldset disabled={!canEdit} className="min-w-0 space-y-5">
        <div className="space-y-3">
          <Switch
            label={t('storeSettings.purchaseRules.freeShipping')}
            description={t('storeSettings.purchaseRules.freeShippingHint')}
            {...register('freeShippingEnabled')}
          />
          {freeEnabled && (
            <div className="sm:pl-4">
              <FormField label={t('storeSettings.purchaseRules.freeShippingAmount')} error={errors.freeShippingFromCop?.message} required>
                <Input inputMode="numeric" autoComplete="off" {...register('freeShippingFromCop')} />
              </FormField>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <Switch
            label={t('storeSettings.purchaseRules.minimum')}
            description={t('storeSettings.purchaseRules.minimumHint')}
            {...register('minimumEnabled')}
          />
          {minimumEnabled && (
            <div className="sm:pl-4">
              <FormField label={t('storeSettings.purchaseRules.minimumAmount')} error={errors.minimumOrderCop?.message} required>
                <Input inputMode="numeric" autoComplete="off" {...register('minimumOrderCop')} />
              </FormField>
            </div>
          )}
        </div>
      </fieldset>

      {save.error && (
        <ErrorState
          title={t('storeSettings.purchaseRules.saveError')}
          message={t('storeSettings.purchaseRules.saveErrorMessage')}
          error={save.error}
        />
      )}
      {saved && !isDirty && (
        <p role="status" className="text-sm font-medium text-[var(--color-success-text)]">
          {t('storeSettings.purchaseRules.saved')}
        </p>
      )}

      {canEdit && (
        <div className="flex justify-end border-t border-[var(--color-border)] pt-2">
          <Button type="submit" variant="primary" isLoading={save.isPending} disabled={!isDirty}>
            <Icon name="Save" size={14} />
            <span>{t('storeSettings.purchaseRules.save')}</span>
          </Button>
        </div>
      )}
    </form>
  );
};

interface PurchaseRulesSectionProps {
  /** Solo el rol propietario define las reglas; los demás roles las ven. */
  canEdit: boolean;
}

/** Envío gratis y compra mínima: reglas del negocio que el servidor aplica al calcular y validar el pedido. */
export const PurchaseRulesSection: React.FC<PurchaseRulesSectionProps> = ({ canEdit }) => {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = usePurchaseRules();
  const titleId = React.useId();

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="space-y-4">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title={t('storeSettings.purchaseRules.loadError')}
        message={t('storeSettings.purchaseRules.loadErrorMessage')}
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="space-y-1">
        <h2 id={titleId} className="text-base font-bold text-[var(--color-text)]">
          {t('storeSettings.purchaseRules.title')}
        </h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.purchaseRules.subtitle')}</p>
      </div>
      {!canEdit && <AlertBanner variant="info" title={t('storeSettings.purchaseRules.ownerOnly')} />}
      <Card role="group" aria-labelledby={titleId} className="space-y-5 p-5">
        <PurchaseRulesForm rules={data} canEdit={canEdit} />
      </Card>
    </div>
  );
};
