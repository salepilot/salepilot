import React from 'react';
import { useTranslation } from '../../../i18n/index';
import { ColorInput } from '../../../atoms/ColorInput';
import { FormField } from '../../../molecules/FormField';
import { Input } from '../../../atoms/Input';
import { Select } from '../../../atoms/Select';
import { Switch } from '../../../atoms/Switch';
import { Textarea } from '../../../atoms/Textarea';
import { IMAGE_ALT_MAX_LENGTH, type StoreAppearanceImage } from '../../appearance.constants';
import { defaultValueFor } from '../schema/defaults';
import { isValueField, type SettingField, type SettingRecord, type SettingValue } from '../schema/field';
import type { SchemaImagePickerRenderer } from './types';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readText = (value: SettingValue | undefined, fallback: string): string =>
  typeof value === 'string' ? value : fallback;

const readNumber = (value: SettingValue | undefined, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

const readBoolean = (value: SettingValue | undefined, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;

const readImage = (value: SettingValue | undefined): StoreAppearanceImage | null => {
  if (!isRecord(value)) return null;
  const { url, alt, width, height, focalX, focalY } = value;
  if (
    typeof url !== 'string' ||
    typeof alt !== 'string' ||
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    typeof focalX !== 'number' ||
    typeof focalY !== 'number'
  ) {
    return null;
  }
  return { url, alt, width, height, focalX, focalY };
};

export interface SchemaFormProps {
  fields: readonly SettingField[];
  values: SettingRecord;
  onChange: (id: string, value: SettingValue) => void;
  idPrefix: string;
  sectionType: string;
  disabled?: boolean;
  /** Mensajes ya traducidos por campo; una imagen usa `image` y `image.alt`. */
  errors?: Readonly<Record<string, string>>;
  imagePicker?: SchemaImagePickerRenderer;
}

interface SchemaFieldProps {
  field: SettingField;
  values: SettingRecord;
  onChange: (id: string, value: SettingValue) => void;
  idPrefix: string;
  sectionType: string;
  disabled: boolean;
  errors: Readonly<Record<string, string>>;
  imagePicker?: SchemaImagePickerRenderer;
}

const SchemaField: React.FC<SchemaFieldProps> = ({
  field,
  values,
  onChange,
  idPrefix,
  sectionType,
  disabled,
  errors,
  imagePicker,
}) => {
  const { t } = useTranslation();

  if (field.visibleWhen) {
    const dependency = values[field.visibleWhen.id];
    if (typeof dependency !== 'string' || !field.visibleWhen.values.includes(dependency)) return null;
  }

  if (field.type === 'header') {
    return <h4 className="pt-2 text-sm font-bold text-[var(--color-text)]">{t(field.labelKey)}</h4>;
  }
  if (field.type === 'paragraph') {
    return <p className="text-xs text-[var(--color-text-muted)]">{t(field.textKey)}</p>;
  }

  const rawValue = values[field.id];
  const value: SettingValue = rawValue === undefined ? defaultValueFor(field) : rawValue;
  const controlId = `${idPrefix}-${field.id}`;
  const label = t(field.labelKey);
  const hint = field.infoKey ? t(field.infoKey) : undefined;
  const error = errors[field.id];

  switch (field.type) {
    case 'text':
      return (
        <FormField label={label} hint={hint} error={error}>
          <Input
            id={controlId}
            value={readText(value, field.default ?? '')}
            maxLength={field.maxLength}
            disabled={disabled}
            {...(field.placeholderKey ? { placeholder: t(field.placeholderKey) } : {})}
            onChange={(event) => onChange(field.id, event.target.value)}
          />
        </FormField>
      );

    case 'textarea':
    case 'richtext':
      return (
        <FormField label={label} hint={hint} error={error}>
          <Textarea
            id={controlId}
            rows={field.type === 'richtext' ? 4 : 3}
            value={readText(value, field.default ?? '')}
            maxLength={field.maxLength}
            disabled={disabled}
            {...(field.type === 'textarea' && field.placeholderKey ? { placeholder: t(field.placeholderKey) } : {})}
            onChange={(event) => onChange(field.id, event.target.value)}
          />
        </FormField>
      );

    case 'url': {
      const urlValue = readText(value, field.default ?? '');
      return (
        <FormField label={label} hint={hint} error={error}>
          <Input
            id={controlId}
            type="url"
            inputMode="url"
            autoComplete="url"
            value={urlValue}
            placeholder={t('storeSettings.os2.urlPlaceholder')}
            disabled={disabled}
            onChange={(event) => onChange(field.id, event.target.value)}
          />
        </FormField>
      );
    }

    case 'select':
      return (
        <FormField label={label} hint={hint} error={error}>
          <Select
            id={controlId}
            value={readText(value, field.default)}
            disabled={disabled}
            options={field.options.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
            onChange={(event) => onChange(field.id, event.target.value)}
          />
        </FormField>
      );

    case 'checkbox':
      return (
        <div className="space-y-1">
          <Switch
            id={controlId}
            label={label}
            description={hint}
            checked={readBoolean(value, field.default)}
            disabled={disabled}
            error={Boolean(error)}
            onChange={(event) => onChange(field.id, event.target.checked)}
          />
          {error && (
            <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
              {error}
            </p>
          )}
        </div>
      );

    case 'range': {
      const numericValue = readNumber(value, field.default);
      const unit = field.unitKey ? t(field.unitKey) : '';
      return (
        <div className="space-y-1">
          <input
            type="range"
            aria-label={label}
            min={field.min}
            max={field.max}
            step={field.step ?? 1}
            value={numericValue}
            disabled={disabled}
            className="h-11 w-full accent-[var(--color-primary)] disabled:opacity-50"
            onChange={(event) => onChange(field.id, Number(event.target.value))}
          />
          <FormField
            label={label}
            hint={[hint, unit].filter((part) => part !== undefined && part !== '').join(' · ') || undefined}
            error={error}
          >
            <Input
              id={controlId}
              type="number"
              min={field.min}
              max={field.max}
              step={field.step ?? 1}
              value={numericValue}
              disabled={disabled}
              onChange={(event) =>
                onChange(field.id, event.target.value === '' ? field.min : Number(event.target.value))
              }
            />
          </FormField>
        </div>
      );
    }

    case 'color': {
      const colorValue = readText(value, field.default);
      const colorIsValid = HEX_COLOR.test(colorValue);
      return (
        <div className="flex items-end gap-2">
          <FormField label={label} hint={hint} error={error} className="min-w-0 flex-1">
            <Input
              id={controlId}
              value={colorValue}
              maxLength={7}
              disabled={disabled}
              onChange={(event) => onChange(field.id, event.target.value)}
            />
          </FormField>
          <ColorInput
            aria-label={label}
            value={colorIsValid ? colorValue : field.default}
            disabled={disabled}
            onChange={(event) => onChange(field.id, event.target.value)}
          />
        </div>
      );
    }

    case 'image_picker': {
      const image = readImage(value);
      const imageError =
        errors[field.id] ??
        errors[`${field.id}.url`] ??
        errors[`${field.id}.width`] ??
        errors[`${field.id}.height`] ??
        errors[`${field.id}.focalX`] ??
        errors[`${field.id}.focalY`];
      const altError = errors[`${field.id}.alt`];
      return (
        <fieldset className="space-y-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
          <legend className="px-1 text-sm font-medium text-[var(--color-text)]">{label}</legend>
          {hint && <p className="text-xs text-[var(--color-text-muted)]">{hint}</p>}
          {imagePicker ? (
            imagePicker({
              id: controlId,
              label,
              value: image,
              onChange: (next) => onChange(field.id, next),
              disabled,
              sectionType,
            })
          ) : (
            <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.os2.imageUnavailable')}</p>
          )}
          {imageError && (
            <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
              {imageError}
            </p>
          )}
          {image && (
            <FormField
              label={t('storeSettings.os2.imageAlt', { name: label })}
              hint={t('storeSettings.os2.imageAltHint')}
              error={altError}
            >
              <Input
                value={image.alt}
                maxLength={IMAGE_ALT_MAX_LENGTH}
                disabled={disabled}
                onChange={(event) => onChange(field.id, { ...image, alt: event.target.value })}
              />
            </FormField>
          )}
        </fieldset>
      );
    }
  }
};

/** Formulario generado desde el schema de una sección o de un bloque. No conoce ningún tipo concreto. */
export const SchemaForm: React.FC<SchemaFormProps> = ({
  fields,
  values,
  onChange,
  idPrefix,
  sectionType,
  disabled = false,
  errors = {},
  imagePicker,
}) => (
  <div className="space-y-4">
    {fields.map((field, index) =>
      isValueField(field) || field.type === 'header' || field.type === 'paragraph' ? (
        <SchemaField
          key={index}
          field={field}
          values={values}
          onChange={onChange}
          idPrefix={idPrefix}
          sectionType={sectionType}
          disabled={disabled}
          errors={errors}
          {...(imagePicker ? { imagePicker } : {})}
        />
      ) : null,
    )}
  </div>
);
