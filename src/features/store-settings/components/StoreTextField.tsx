import React from 'react';
import { FormField, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { StoreSettingsFormState } from '../hooks/useStoreSettingsForm';
import type { StoreSettingsFormValues } from '../model/storeSettingsForm';

interface StoreTextFieldProps {
  form: StoreSettingsFormState['form'];
  name: keyof StoreSettingsFormValues;
  label: TranslationKey;
  placeholder?: TranslationKey;
  required?: boolean;
}

/** Campo de texto del formulario de «Mi tienda»: etiqueta, error en español y registro en RHF. */
export const StoreTextField: React.FC<StoreTextFieldProps> = ({ form, name, label, placeholder, required = true }) => {
  const { t } = useTranslation();
  return (
    <FormField label={t(label)} error={form.formState.errors[name]?.message} required={required}>
      <Input id={name} {...form.register(name)} {...(placeholder ? { placeholder: t(placeholder) } : {})} />
    </FormField>
  );
};
