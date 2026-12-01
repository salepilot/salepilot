import React from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertBanner, Button, Card, ErrorState, FormField, Icon, IconButton, Input, Skeleton, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useDeliveryOptions, useSaveDeliveryOptions, type StoreDeliveryOption } from '../api/useDeliveryOptions';
import {
  DELIVERY_LIMITS,
  EMPTY_DELIVERY_OPTION,
  deliveryOptionsFormSchema,
  toDeliveryFormValues,
  toDeliveryInput,
  type DeliveryOptionsFormValues,
} from '../model/deliveryOptionsForm';

interface DeliveryOptionsFormProps {
  options: readonly StoreDeliveryOption[];
  canEdit: boolean;
}

const DeliveryOptionsForm: React.FC<DeliveryOptionsFormProps> = ({ options, canEdit }) => {
  const { t } = useTranslation();
  const save = useSaveDeliveryOptions();
  const [saved, setSaved] = React.useState(false);
  const { register, handleSubmit, control, reset, formState } = useForm<DeliveryOptionsFormValues>({
    resolver: zodResolver(deliveryOptionsFormSchema()),
    defaultValues: toDeliveryFormValues(options),
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const names = useWatch({ control, name: 'items' });
  const { errors, isDirty } = formState;
  const atLimit = fields.length >= DELIVERY_LIMITS.options;

  const submit = handleSubmit(async (values) => {
    setSaved(false);
    try {
      const result = await save.mutateAsync(toDeliveryInput(values));
      reset(toDeliveryFormValues(result));
      setSaved(true);
    } catch {
      // El error queda en save.error y se muestra abajo.
    }
  });

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
      <fieldset disabled={!canEdit} className="min-w-0 space-y-4">
        {fields.length === 0 && <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.deliveryOptions.empty')}</p>}
        <ul className="space-y-4">
          {fields.map((field, index) => {
            const name = names?.[index]?.name ?? '';
            const rowErrors = errors.items?.[index];
            return (
              <li key={field.id} className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
                <div className={RESPONSIVE_GRID.form}>
                  <FormField label={t('storeSettings.deliveryOptions.name')} error={rowErrors?.name?.message} required>
                    <Input autoComplete="off" maxLength={DELIVERY_LIMITS.nameMax} {...register(`items.${index}.name`)} />
                  </FormField>
                  <FormField label={t('storeSettings.deliveryOptions.cost')} error={rowErrors?.cost?.message} required>
                    <Input inputMode="numeric" autoComplete="off" {...register(`items.${index}.cost`)} />
                  </FormField>
                </div>
                <FormField
                  label={t('storeSettings.deliveryOptions.days')}
                  hint={t('storeSettings.deliveryOptions.daysHint')}
                  error={rowErrors?.estimatedDays?.message}
                  required
                >
                  <Input autoComplete="off" maxLength={DELIVERY_LIMITS.daysMax} {...register(`items.${index}.estimatedDays`)} />
                </FormField>
                <div className="flex items-center justify-between gap-3">
                  <Switch label={t('storeSettings.deliveryOptions.enabled')} {...register(`items.${index}.isEnabled`)} />
                  {canEdit && (
                    <IconButton
                      variant="ghost"
                      aria-label={name ? t('storeSettings.deliveryOptions.remove', { name }) : t('storeSettings.deliveryOptions.removeUnnamed')}
                      onClick={() => remove(index)}
                    >
                      <Icon name="Trash2" size={16} />
                    </IconButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" disabled={atLimit} onClick={() => append({ ...EMPTY_DELIVERY_OPTION })}>
              <Icon name="Plus" size={14} />
              <span>{t('storeSettings.deliveryOptions.add')}</span>
            </Button>
            {atLimit && <span className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.deliveryOptions.limit', { max: DELIVERY_LIMITS.options })}</span>}
          </div>
        )}
      </fieldset>

      {save.error && (
        <ErrorState
          title={t('storeSettings.deliveryOptions.saveError')}
          message={t('storeSettings.deliveryOptions.saveErrorMessage')}
          error={save.error}
        />
      )}
      {saved && !isDirty && (
        <p role="status" className="text-sm font-medium text-[var(--color-success-text)]">
          {t('storeSettings.deliveryOptions.saved')}
        </p>
      )}

      {canEdit && (
        <div className="flex justify-end pt-2">
          <Button type="submit" variant="primary" isLoading={save.isPending} disabled={!isDirty}>
            <Icon name="Save" size={14} />
            <span>{t('storeSettings.deliveryOptions.save')}</span>
          </Button>
        </div>
      )}
    </form>
  );
};

interface DeliveryOptionsSectionProps {
  /** Propietario y administración (`x-roles` del contrato); los demás roles las ven. */
  canEdit: boolean;
}

/** Opciones de entrega que el comprador elige al pagar. Publicar la tienda exige al menos una activa. */
export const DeliveryOptionsSection: React.FC<DeliveryOptionsSectionProps> = ({ canEdit }) => {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = useDeliveryOptions();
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
        title={t('storeSettings.deliveryOptions.loadError')}
        message={t('storeSettings.deliveryOptions.loadErrorMessage')}
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="space-y-1">
        <h2 id={titleId} className="text-base font-bold text-[var(--color-text)]">
          {t('storeSettings.deliveryOptions.title')}
        </h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.deliveryOptions.subtitle')}</p>
      </div>
      {!canEdit && <AlertBanner variant="info" title={t('storeSettings.deliveryOptions.noPermission')} />}
      <Card role="group" aria-labelledby={titleId} className="space-y-5">
        <DeliveryOptionsForm options={data} canEdit={canEdit} />
      </Card>
    </div>
  );
};
