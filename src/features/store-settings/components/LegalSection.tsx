import React from 'react';
import { useWatch } from 'react-hook-form';
import { Button, ErrorState, FormField, Icon, Input, Select, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { RUT_ACCEPT_ATTRIBUTE, RUT_INPUT_ID, TAX_REGIME_OPTIONS } from '../api/storeSettings.constants';
import { useSingleOpen } from '../hooks/useSingleOpen';
import type { StoreSettingsFormState } from '../hooks/useStoreSettingsForm';
import { todayIso } from '../model/storeSettingsForm';
import { SettingsDisclosure } from './SettingsDisclosure';
import { StoreTextField } from './StoreTextField';

type LegalRow = 'seller' | 'tax' | 'review' | 'assistant';
const SELLER_FIELDS = ['companyName', 'nit', 'address', 'phone', 'supportEmail'] as const;

interface LegalSectionProps {
  form: StoreSettingsFormState['form'];
  rut: StoreSettingsFormState['rut'];
  rutInputRef: StoreSettingsFormState['rutInputRef'];
  canEdit: boolean;
}

/** Datos del vendedor, régimen tributario con RUT, fecha de revisión legal y asistente. */
export const LegalSection: React.FC<LegalSectionProps> = ({ form, rut, rutInputRef, canEdit }) => {
  const { t } = useTranslation();
  const { errors } = form.formState;
  const values = useWatch({ control: form.control });
  const sellerMissing = SELLER_FIELDS.filter((field) => !(values[field] ?? '').trim()).length;
  const sellerHasErrors = SELLER_FIELDS.some((field) => errors[field]);
  const taxHasErrors = Boolean(errors.taxRegime);
  const reviewHasErrors = Boolean(errors.legalReviewedDate);
  // Arranca abierta la primera fila con algo por completar; si todo está completo, todas cerradas.
  const firstPending: LegalRow | null = sellerMissing > 0 ? 'seller' : !values.rutFileName ? 'tax' : !values.legalReviewedDate ? 'review' : null;
  const { openId, toggle } = useSingleOpen<LegalRow>(firstPending);
  const errorLabel = t('storeSettings.form.sectionHasErrors');
  const missingSummary = (missing: number) => (missing === 0 ? t('storeSettings.form.summaryComplete') : t('storeSettings.form.summaryMissing', { count: missing }));

  const handleRutChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    // Se limpia el input para poder elegir de nuevo el mismo archivo.
    input.value = '';
    if (file) rut.attach(file);
  };

  return (
    <div className="space-y-0">
      <SettingsDisclosure
        headingLevel={2}
        title={t('storeSettings.form.legalSection')}
        summary={missingSummary(sellerMissing)}
        isOpen={openId === 'seller' || sellerHasErrors}
        onToggle={() => toggle('seller')}
        hasErrors={sellerHasErrors}
        errorLabel={errorLabel}
      >
        <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.form.legalNotice')}</p>
        <div className={RESPONSIVE_GRID.form}>
          <StoreTextField form={form} name="companyName" label="storeSettings.form.companyName" />
          <StoreTextField form={form} name="nit" label="storeSettings.form.nit" placeholder="storeSettings.form.nitPlaceholder" />
          <StoreTextField form={form} name="address" label="storeSettings.form.address" />
          <StoreTextField form={form} name="phone" label="storeSettings.form.phone" />
          <StoreTextField form={form} name="supportEmail" label="storeSettings.form.supportEmail" />
        </div>
      </SettingsDisclosure>

      <SettingsDisclosure
        headingLevel={2}
        title={t('storeSettings.form.taxSection')}
        summary={<span className="truncate">{values.rutFileName ? values.rutFileName : t('storeSettings.form.summaryNoRut')}</span>}
        isOpen={openId === 'tax' || taxHasErrors}
        onToggle={() => toggle('tax')}
        hasErrors={taxHasErrors}
        errorLabel={errorLabel}
      >
        <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.form.taxNotice')}</p>

        <div className="space-y-4">
          <FormField label={t('storeSettings.form.taxRegimeLabel')} error={errors.taxRegime?.message}>
            <Select
              id="taxRegime"
              {...form.register('taxRegime')}
              options={TAX_REGIME_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
            />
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
              onChange={handleRutChange}
            />

            {rut.fileName ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)]/20">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon size={20} name="CircleCheck" className="w-5 h-5 shrink-0 text-[var(--color-success-text)]" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--color-text)] truncate">{rut.fileName}</p>
                    <span className="inline-block text-[10px] font-medium text-[var(--color-success-text)]">
                      {t('storeSettings.form.rutUploadedBadge')}
                    </span>
                  </div>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button type="button" size="sm" variant="outline" onClick={() => rutInputRef.current?.click()}>
                      <Icon size={14} name="Upload" className="w-3.5 h-3.5" />
                      {t('storeSettings.form.uploadRut')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`${t('storeSettings.form.removeRutNamed')}: ${rut.fileName}`}
                      onClick={rut.remove}
                    >
                      <Icon name="Trash" size={14} />
                      <span>{t('storeSettings.form.removeRut')}</span>
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 text-center space-y-2">
                <Icon size={24} name="Upload" className="w-6 h-6 mx-auto text-[var(--color-text-muted)]" />
                <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.form.rutDocumentHint')}</p>
                {canEdit && (
                  <Button type="button" size="sm" onClick={() => rutInputRef.current?.click()}>
                    <Icon size={16} name="Upload" className="w-4 h-4" />
                    {t('storeSettings.form.uploadRut')}
                  </Button>
                )}
              </div>
            )}

            <p role="status" className="text-xs text-[var(--color-text-muted)]">
              {rut.isUploading ? t('storeSettings.form.rutUploading') : rut.status}
            </p>
            {rut.invalid && (
              <p role="alert" className="text-xs font-medium text-[var(--color-danger-text)]">
                {rut.invalid}
              </p>
            )}
            {rut.uploadError && (
              <ErrorState
                title={t('storeSettings.form.rutUploadError')}
                message={t('storeSettings.form.rutUploadErrorMessage')}
                error={rut.uploadError}
              />
            )}
          </div>
        </div>
      </SettingsDisclosure>

      <SettingsDisclosure
        headingLevel={2}
        title={t('storeSettings.form.reviewSection')}
        summary={values.legalReviewedDate ? values.legalReviewedDate : t('storeSettings.form.summaryNoDate')}
        isOpen={openId === 'review' || reviewHasErrors}
        onToggle={() => toggle('review')}
        hasErrors={reviewHasErrors}
        errorLabel={errorLabel}
      >
        <div className="max-w-xs">
          <FormField
            label={t('storeSettings.form.reviewDate')}
            hint={t('storeSettings.form.reviewHint')}
            error={errors.legalReviewedDate?.message}
          >
            <Input id="legalReviewedDate" type="date" max={todayIso()} {...form.register('legalReviewedDate')} />
          </FormField>
        </div>
      </SettingsDisclosure>

      <SettingsDisclosure
        headingLevel={2}
        title={t('storeSettings.form.assistantSection')}
        summary={values.assistantEnabled ? t('storeSettings.form.summaryOn') : t('storeSettings.form.summaryOff')}
        isOpen={openId === 'assistant'}
        onToggle={() => toggle('assistant')}
      >
        <Switch
          label={t('storeSettings.form.assistant')}
          description={t('storeSettings.form.assistantHint')}
          {...form.register('assistantEnabled')}
        />
      </SettingsDisclosure>
    </div>
  );
};
