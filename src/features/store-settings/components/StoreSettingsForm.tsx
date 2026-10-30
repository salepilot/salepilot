import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { CheckCircle, FileText, Upload } from 'lucide-react';
import { ApiError } from '@/shared/api';
import { Button, ErrorState, FormField, Icon, Input, Switch, Textarea } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { RUT_ACCEPT_ATTRIBUTE, RUT_INPUT_ID } from '../api/storeSettings.constants';
import { useSaveStoreSettings, useUploadStoreRut, type StoreSettings, type StoreSettingsUpdate } from '../api/useStoreSettings';
import { validateRutFile } from '../model/rutFile';

type Translate = (key: TranslationKey) => string;

const HTTP_URL = /^https?:\/\/\S+$/i;
const NIT = /^[\d.\-\s]{7,16}$/;
const PHONE = /^\+?[\d\s()-]{7,20}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const POLICY_MAX = 8000;

const todayIso = (): string => new Date().toISOString().slice(0, 10);

const createSchema = (t: Translate) => {
  const optionalUrl = z.string().trim().refine((value) => value === '' || HTTP_URL.test(value), t('storeSettings.form.errUrl'));
  const policy = z.string().max(POLICY_MAX, t('storeSettings.form.errPolicyLength'));
  return z.object({
    companyName: z.string().trim().min(2, t('storeSettings.form.errCompanyName')),
    nit: z.string().trim().regex(NIT, t('storeSettings.form.errNit')),
    address: z.string().trim().min(5, t('storeSettings.form.errAddress')),
    phone: z.string().trim().regex(PHONE, t('storeSettings.form.errPhone')),
    supportEmail: z.string().trim().email(t('storeSettings.form.errEmail')),
    taxRegime: z.enum(['no_responsible_iva', 'responsible_iva', 'simple_regime']),
    rutFileName: z.string().trim().min(1, t('storeSettings.form.errRutRequired')),
    rutFileUrl: z.string().optional(),
    pqrChannelUrl: optionalUrl,
    termsUrl: optionalUrl,
    privacyUrl: optionalUrl,
    shipping: policy,
    returns: policy,
    warranty: policy,
    rightOfWithdrawal: policy,
    assistantEnabled: z.boolean(),
    legalReviewedDate: z
      .string()
      .refine((value) => value === '' || ISO_DATE.test(value), t('storeSettings.form.errReviewDate'))
      .refine((value) => value === '' || value <= todayIso(), t('storeSettings.form.errReviewDateFuture')),
  });
};

type FormValues = z.infer<ReturnType<typeof createSchema>>;

const toFormValues = (settings: StoreSettings): FormValues => ({
  ...settings.legalData,
  taxRegime: settings.legalData.taxRegime ?? 'no_responsible_iva',
  rutFileName: settings.legalData.rutFileName ?? '',
  rutFileUrl: settings.legalData.rutFileUrl ?? '',
  pqrChannelUrl: settings.pqrChannelUrl,
  termsUrl: settings.termsUrl,
  privacyUrl: settings.privacyUrl,
  ...settings.policies,
  assistantEnabled: settings.assistantEnabled,
  legalReviewedDate: settings.legalReviewedDate ?? '',
});

const toUpdate = (values: FormValues, version: number): StoreSettingsUpdate => {
  const legalData: StoreSettingsUpdate['legalData'] = {
    companyName: values.companyName,
    nit: values.nit,
    address: values.address,
    phone: values.phone,
    supportEmail: values.supportEmail,
    taxRegime: values.taxRegime,
    rutFileName: values.rutFileName,
    rutFileUrl: values.rutFileUrl,
  };
  return {
    version,
    legalData,
    policies: {
      shipping: values.shipping,
      returns: values.returns,
      warranty: values.warranty,
      rightOfWithdrawal: values.rightOfWithdrawal,
    },
    pqrChannelUrl: values.pqrChannelUrl,
    termsUrl: values.termsUrl,
    privacyUrl: values.privacyUrl,
    assistantEnabled: values.assistantEnabled,
    legalReviewedDate: values.legalReviewedDate === '' ? null : values.legalReviewedDate,
  };
};

interface StoreSettingsFormProps {
  settings: StoreSettings;
  canEdit: boolean;
  onReload: () => void;
}

export const StoreSettingsForm: React.FC<StoreSettingsFormProps> = ({ settings, canEdit, onReload }) => {
  const { t } = useTranslation();
  const save = useSaveStoreSettings();
  const [saved, setSaved] = useState(false);
  const uploadRut = useUploadStoreRut();
  const rutInputRef = useRef<HTMLInputElement>(null);
  // El archivo elegido espera en memoria: solo se sube al guardar.
  const [rutFile, setRutFile] = useState<File | null>(null);
  const [rutInvalid, setRutInvalid] = useState<string | null>(null);
  const [rutStatus, setRutStatus] = useState('');

  const schema = useMemo(() => createSchema(t), [t]);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isDirty },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: toFormValues(settings) });

  const currentRutFileName = useWatch({ control, name: 'rutFileName' });

  // Tras guardar (o recargar) el formulario parte de lo que dice el servidor.
  useEffect(() => {
    reset(toFormValues(settings));
  }, [settings, reset]);

  const handleRutFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    // Se limpia el input para poder elegir de nuevo el mismo archivo.
    input.value = '';
    if (!file) return;
    setRutStatus('');
    const invalid = validateRutFile(file, t('storeSettings.form.errRutInvalid'));
    if (invalid) {
      setRutInvalid(invalid);
      return;
    }
    setRutInvalid(null);
    setRutFile(file);
    setValue('rutFileName', file.name, { shouldDirty: true, shouldValidate: true });
    setRutStatus(t('storeSettings.form.rutUploadedStatus'));
  };

  const handleRemoveRut = () => {
    uploadRut.reset();
    setRutInvalid(null);
    setRutFile(null);
    setValue('rutFileName', '', { shouldDirty: true, shouldValidate: true });
    setValue('rutFileUrl', '', { shouldDirty: true });
    setRutStatus(t('storeSettings.form.rutRemovedStatus'));
  };

  const onSubmit = async (values: FormValues) => {
    setSaved(false);
    try {
      const rut = rutFile ? await uploadRut.mutateAsync(rutFile) : null;
      const current = rut ? { ...values, rutFileName: rut.rutFileName, rutFileUrl: rut.rutFileUrl } : values;
      await save.mutateAsync(toUpdate(current, settings.version));
      setRutFile(null);
      setSaved(true);
    } catch {
      // El error se muestra abajo desde save.error o uploadRut.error
    }
  };

  const isConflict = save.error instanceof ApiError && save.error.code === 'version_conflict';

  const field = (name: keyof FormValues, label: TranslationKey, options?: { hint?: TranslationKey; placeholder?: TranslationKey }) => (
    <FormField
      label={t(label)}
      error={errors[name]?.message}
      required={!['pqrChannelUrl', 'termsUrl', 'privacyUrl', 'legalReviewedDate', 'rutFileName', 'rutFileUrl'].includes(name)}
      {...(options?.hint ? { hint: t(options.hint) } : {})}
    >
      <Input
        id={name}
        {...register(name)}
        {...(options?.placeholder ? { placeholder: t(options.placeholder) } : {})}
      />
    </FormField>
  );

  const policyField = (name: 'shipping' | 'returns' | 'warranty' | 'rightOfWithdrawal', label: TranslationKey) => (
    <FormField label={t(label)} error={errors[name]?.message} hint={t('storeSettings.form.policyHint')}>
      <Textarea id={name} rows={5} {...register(name)} />
    </FormField>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8">
      <fieldset disabled={!canEdit} className="space-y-8 min-w-0">
        <section aria-labelledby="settings-legal" className="space-y-4">
          <div>
            <h2 id="settings-legal" className="text-base font-bold text-[var(--color-text)]">
              {t('storeSettings.form.legalSection')}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.form.legalNotice')}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {field('companyName', 'storeSettings.form.companyName')}
            {field('nit', 'storeSettings.form.nit', { placeholder: 'storeSettings.form.nitPlaceholder' })}
            {field('address', 'storeSettings.form.address')}
            {field('phone', 'storeSettings.form.phone')}
            {field('supportEmail', 'storeSettings.form.supportEmail')}
          </div>
        </section>

        {/* Sección: Régimen Tributario y RUT (Solo Colombia) */}
        <section aria-labelledby="settings-tax" className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
          <div className="space-y-1">
            <h2 id="settings-tax" className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
              <Icon icon={FileText} size="md" variant="primary" aria-hidden="true" className="shrink-0" />
              {t('storeSettings.form.taxSection')}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.form.taxNotice')}</p>
          </div>

          <div className="space-y-4">
            <FormField label={t('storeSettings.form.taxRegimeLabel')} error={errors.taxRegime?.message}>
              <select
                id="taxRegime"
                {...register('taxRegime')}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] cursor-pointer"
              >
                {/* eslint-disable-next-line i18next/no-literal-string */}
                <option value="no_responsible_iva">{t('storeSettings.form.taxRegimeNoResponsible')}</option>
                {/* eslint-disable-next-line i18next/no-literal-string */}
                <option value="responsible_iva">{t('storeSettings.form.taxRegimeResponsible')}</option>
                {/* eslint-disable-next-line i18next/no-literal-string */}
                <option value="simple_regime">{t('storeSettings.form.taxRegimeSimple')}</option>
              </select>
            </FormField>

            <div className="space-y-2">
              <p id="rut-label" className="text-sm font-medium text-[var(--color-text)]">
                {t('storeSettings.form.rutDocumentLabel')}
              </p>
              <input
                ref={rutInputRef}
                id={RUT_INPUT_ID}
                type="file"
                accept={RUT_ACCEPT_ATTRIBUTE}
                aria-labelledby="rut-label"
                tabIndex={-1}
                className="sr-only"
                onChange={handleRutFileUpload}
              />

              {currentRutFileName ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)]/20">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon icon={CheckCircle} size="md" variant="success" aria-hidden="true" className="shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--color-text)] truncate">{currentRutFileName}</p>
                      <span className="inline-block text-[10px] font-medium text-[var(--color-success-text)]">
                        {t('storeSettings.form.rutUploadedBadge')}
                      </span>
                    </div>
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button type="button" size="sm" variant="outline" onClick={() => rutInputRef.current?.click()}>
                        <Icon icon={Upload} size="xs" aria-hidden="true" />
                        {t('storeSettings.form.uploadRut')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                                        aria-label={`${t('storeSettings.form.removeRutNamed')}: ${currentRutFileName}`}
                        onClick={handleRemoveRut}
                      >
                        {t('storeSettings.form.removeRut')}
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 text-center space-y-2">
                  <Icon icon={Upload} size="lg" variant="muted" aria-hidden="true" className="mx-auto" />
                  <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.form.rutDocumentHint')}</p>
                  {canEdit && (
                    <Button type="button" size="sm" onClick={() => rutInputRef.current?.click()}>
                      <Icon icon={Upload} size="sm" aria-hidden="true" />
                      {t('storeSettings.form.uploadRut')}
                    </Button>
                  )}
                </div>
              )}

              <p role="status" className="text-xs text-[var(--color-text-muted)]">
                {uploadRut.isPending ? t('storeSettings.form.rutUploading') : rutStatus}
              </p>
              {errors.rutFileName?.message && !currentRutFileName && (
                <p role="alert" className="text-xs font-medium text-[var(--color-danger-text)]">
                  {errors.rutFileName.message}
                </p>
              )}
              {rutInvalid && (
                <p role="alert" className="text-xs font-medium text-[var(--color-danger-text)]">
                  {rutInvalid}
                </p>
              )}
              {uploadRut.error && (
                <ErrorState
                  title={t('storeSettings.form.rutUploadError')}
                  message={t('storeSettings.form.rutUploadErrorMessage')}
                  error={uploadRut.error}
                />
              )}
            </div>
          </div>
        </section>

        <section aria-labelledby="settings-links" className="space-y-4">
          <h2 id="settings-links" className="text-base font-bold text-[var(--color-text)]">
            {t('storeSettings.form.linksSection')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {field('pqrChannelUrl', 'storeSettings.form.pqrUrl', { placeholder: 'storeSettings.form.urlPlaceholder' })}
            {field('termsUrl', 'storeSettings.form.termsUrl', { placeholder: 'storeSettings.form.urlPlaceholder' })}
            {field('privacyUrl', 'storeSettings.form.privacyUrl', { placeholder: 'storeSettings.form.urlPlaceholder' })}
          </div>
        </section>

        <section aria-labelledby="settings-policies" className="space-y-4">
          <h2 id="settings-policies" className="text-base font-bold text-[var(--color-text)]">
            {t('storeSettings.form.policiesSection')}
          </h2>
          {policyField('shipping', 'storeSettings.form.shipping')}
          {policyField('returns', 'storeSettings.form.returns')}
          {policyField('warranty', 'storeSettings.form.warranty')}
          {policyField('rightOfWithdrawal', 'storeSettings.form.withdrawal')}
        </section>

        <section aria-labelledby="settings-review" className="space-y-4">
          <h2 id="settings-review" className="text-base font-bold text-[var(--color-text)]">
            {t('storeSettings.form.reviewSection')}
          </h2>
          <div className="max-w-xs">
            <FormField
              label={t('storeSettings.form.reviewDate')}
              hint={t('storeSettings.form.reviewHint')}
              error={errors.legalReviewedDate?.message}
            >
              <Input id="legalReviewedDate" type="date" max={todayIso()} {...register('legalReviewedDate')} />
            </FormField>
          </div>
          <Switch
            label={t('storeSettings.form.assistant')}
            description={t('storeSettings.form.assistantHint')}
            {...register('assistantEnabled')}
          />
        </section>
      </fieldset>

      {save.error && (
        <div>
          <ErrorState
            title={isConflict ? t('storeSettings.form.conflictTitle') : t('storeSettings.form.saveError')}
            message={isConflict ? t('storeSettings.form.conflictMessage') : t('storeSettings.form.saveErrorMessage')}
            error={save.error}
            {...(isConflict ? { onRetry: onReload } : {})}
          />
        </div>
      )}

      {saved && !save.error && (
        <p role="status" className="text-sm font-medium text-emerald-700">
          {t('storeSettings.form.saved')}
        </p>
      )}

      {canEdit && (
        <Button type="submit" variant="primary" isLoading={save.isPending || uploadRut.isPending} disabled={!isDirty}>
          {t('storeSettings.form.save')}
        </Button>
      )}
    </form>
  );
};
