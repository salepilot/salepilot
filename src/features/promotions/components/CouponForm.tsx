import React, { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiError, withRequestId } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { Button, FormAlert, FormField, Icon, Input, SegmentedControl, UnsavedChangesGuard } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import {
  COUPON_CODE_MAX,
  COUPON_CODE_TAKEN,
  COUPON_KINDS,
  HTTP_CONFLICT,
  HTTP_UNPROCESSABLE,
  type Coupon,
  type CouponCreate,
  type CouponUpdate,
} from '../api/promotions.constants';
import {
  EMPTY_COUPON_FORM,
  buildCouponSchema,
  couponToFormValues,
  toCouponCreate,
  toCouponUpdate,
  type CouponFormOutput,
  type CouponFormValues,
} from '../model/couponForm';

/** Campo del formulario que corresponde a cada campo que nombra el servidor en un 422. */
const SERVER_FIELD_TO_FORM: Readonly<Record<string, keyof CouponFormValues>> = {
  code: 'code',
  name: 'name',
  kind: 'kind',
  value: 'value',
  minSubtotalCop: 'minSubtotal',
  maxRedemptions: 'maxRedemptions',
  startsAt: 'startsAt',
  endsAt: 'endsAt',
};

type CouponFormProps =
  | {
      mode: 'create';
      onSubmit: (body: CouponCreate) => Promise<Coupon>;
      onSaved: (coupon: Coupon) => void;
      onCancel: () => void;
    }
  | {
      mode: 'edit';
      coupon: Coupon;
      onSubmit: (body: CouponUpdate) => Promise<Coupon>;
      onSaved: (coupon: Coupon) => void;
      onCancel: () => void;
      disabled?: boolean;
    };

/**
 * Alta y edición del cupón (RHF + Zod). En edición el código, el tipo y el valor no cambian: la ficha los muestra y el
 * formulario solo cambia nombre, mínimo, tope de usos y vigencia. Errores del servidor: 409 al código, 422 al campo.
 */
export const CouponForm: React.FC<CouponFormProps> = (props) => {
  const { t } = useTranslation();
  const { mode, onCancel } = props;
  const coupon = props.mode === 'edit' ? props.coupon : null;
  const disabled = props.mode === 'edit' && Boolean(props.disabled);
  const [submitError, setSubmitError] = useState('');
  const [saved, setSaved] = useState<Coupon | null>(null);

  const schema = useMemo(() => buildCouponSchema(t, mode), [t, mode]);
  const {
    register,
    control,
    handleSubmit,
    setError,

    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<CouponFormValues, unknown, CouponFormOutput>({
    resolver: zodResolver(schema),
    defaultValues: coupon ? couponToFormValues(coupon) : EMPTY_COUPON_FORM,
  });

  // Tras guardar, el cupón actualizado pasa a ser el valor base: el formulario queda sin cambios pendientes.
  const couponUpdatedAt = coupon ? JSON.stringify(coupon) : '';
  useEffect(() => {
    if (coupon) reset(couponToFormValues(coupon));
    // Solo reacciona a un cupón distinto del servidor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couponUpdatedAt]);

  const kind = useWatch({ control, name: 'kind' });

  const onValid = async (data: CouponFormOutput) => {
    setSubmitError('');
    try {
      const result =
        props.mode === 'create' ? await props.onSubmit(toCouponCreate(data)) : await props.onSubmit(toCouponUpdate(data));
      setSaved(result);
    } catch (error) {
      if (error instanceof ApiError && error.status === HTTP_CONFLICT && error.code === COUPON_CODE_TAKEN) {
        setError('code', { message: t('promotions.form.errors.codeTaken') });
        return;
      }
      const serverField = error instanceof ApiError && error.status === HTTP_UNPROCESSABLE ? error.details?.field : undefined;
      const formField = typeof serverField === 'string' ? SERVER_FIELD_TO_FORM[serverField] : undefined;
      if (formField) {
        // El texto lo da el catálogo, no el servidor; el campo marcado dice dónde corregir.
        setError(formField, { message: t('promotions.form.error') });
        return;
      }
      setSubmitError(withRequestId(t('promotions.form.error'), error, t('errors.requestId')));
    }
  };

  // La navegación ocurre en un efecto: así la guarda ya ve el formulario sin cambios pendientes.
  useEffect(() => {
    if (saved) props.onSaved(saved);
    // Solo reacciona al guardado; `onSaved` puede cambiar de identidad en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  const isEdit = mode === 'edit';
  const valueLabel = kind === 'percent' ? t('promotions.form.valuePercent') : t('promotions.form.valueFixed');
  const valueHint = kind === 'percent' ? t('promotions.form.valuePercentHint') : t('promotions.form.valueFixedHint');

  return (
    <form onSubmit={handleSubmit(onValid)} noValidate className="space-y-5">
      <UnsavedChangesGuard isDirty={isDirty && saved === null} onDiscard={onCancel} showBanner={false} />
      {submitError && <FormAlert message={submitError} />}

      {!isEdit && (
        <>
          <FormField label={t('promotions.form.code')} hint={t('promotions.form.codeHint')} error={errors.code?.message} required>
            <Input
              {...register('code')}
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={COUPON_CODE_MAX}
              placeholder={t('promotions.form.codePlaceholder')}
              className="uppercase"
            />
          </FormField>

          <Controller
            control={control}
            name="kind"
            render={({ field }) => (
              <SegmentedControl
                label={t('promotions.form.kind')}
                value={field.value}
                onChange={field.onChange}
                fill
                options={COUPON_KINDS.map((value) => ({ value, label: t(`promotions.kind.${value}`) }))}
              />
            )}
          />

          <FormField label={valueLabel} hint={valueHint} error={errors.value?.message} required>
            <Input {...register('value')} type="text" inputMode="decimal" autoComplete="off" />
          </FormField>
        </>
      )}

      <FormField label={t('promotions.form.name')} hint={t('promotions.form.nameHint')} error={errors.name?.message} required>
        <Input {...register('name')} autoComplete="off" disabled={disabled} placeholder={t('promotions.form.namePlaceholder')} />
      </FormField>

      <div className={RESPONSIVE_GRID.form}>
        <FormField label={t('promotions.form.minSubtotal')} hint={t('promotions.form.minSubtotalHint')} error={errors.minSubtotal?.message}>
          <Input {...register('minSubtotal')} type="text" inputMode="decimal" autoComplete="off" disabled={disabled} />
        </FormField>
        <FormField label={t('promotions.form.maxRedemptions')} hint={t('promotions.form.maxRedemptionsHint')} error={errors.maxRedemptions?.message}>
          <Input {...register('maxRedemptions')} type="text" inputMode="numeric" autoComplete="off" disabled={disabled} />
        </FormField>
        <FormField label={t('promotions.form.startsAt')} error={errors.startsAt?.message}>
          <Input {...register('startsAt')} type="date" disabled={disabled} />
        </FormField>
        <FormField label={t('promotions.form.endsAt')} hint={t('promotions.form.validityHint')} error={errors.endsAt?.message}>
          <Input {...register('endsAt')} type="date" disabled={disabled} />
        </FormField>
      </div>

      <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          <Icon name="X" size={16} />
          <span>{t('promotions.form.cancel')}</span>
        </Button>
        {!disabled && (
          <Button type="submit" variant="primary" isLoading={isSubmitting} disabled={isSubmitting}>
            <Icon name={isEdit ? 'Save' : 'Plus'} size={16} />
            <span>{isSubmitting ? t('promotions.form.saving') : t(isEdit ? 'promotions.form.submitEdit' : 'promotions.form.submitCreate')}</span>
          </Button>
        )}
      </div>
    </form>
  );
};
