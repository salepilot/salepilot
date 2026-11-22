import type { Control, FieldErrors, UseFormRegister, UseFormSetValue } from 'react-hook-form';
import { useWatch } from 'react-hook-form';
import { FormField, Input, Select, type SelectOption } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { COMPONENT_KEYS, DENSITIES, FONT_PAIRS, INHERIT, PALETTE_KEYS, RADII, SHADOWS, SPACINGS, type ComponentKey, type PaletteKey } from '../lib/design.constants';
import type { TokensFormValues } from '../lib/designForm';
import { ContrastBadge } from './ContrastBadge';

interface FieldsProps {
  control: Control<TokensFormValues>;
  register: UseFormRegister<TokensFormValues>;
  setValue: UseFormSetValue<TokensFormValues>;
  errors: FieldErrors<TokensFormValues>;
  disabled: boolean;
}

const PALETTE_NAMES: Record<PaletteKey, string> = {
  primary: t('design.colors.primary'),
  accent: t('design.colors.accent'),
  success: t('design.colors.success'),
  warning: t('design.colors.warning'),
  danger: t('design.colors.danger'),
};
const COMPONENT_NAMES: Record<ComponentKey, string> = {
  button: t('design.components.button'),
  input: t('design.components.input'),
  table: t('design.components.table'),
  card: t('design.components.card'),
};
const FONT_LABELS: Record<(typeof FONT_PAIRS)[number], string> = {
  system: t('design.options.fontPair.system'),
  'inter-inter': t('design.options.fontPair.inter-inter'),
  'manrope-inter': t('design.options.fontPair.manrope-inter'),
  'sora-inter': t('design.options.fontPair.sora-inter'),
};
const SPACING_LABELS: Record<(typeof SPACINGS)[number], string> = {
  compact: t('design.options.spacing.compact'),
  comfortable: t('design.options.spacing.comfortable'),
  spacious: t('design.options.spacing.spacious'),
};
const RADIUS_LABELS: Record<(typeof RADII)[number], string> = {
  none: t('design.options.radius.none'),
  sm: t('design.options.radius.sm'),
  md: t('design.options.radius.md'),
  lg: t('design.options.radius.lg'),
  xl: t('design.options.radius.xl'),
};
const SHADOW_LABELS: Record<(typeof SHADOWS)[number], string> = {
  none: t('design.options.shadow.none'),
  soft: t('design.options.shadow.soft'),
  medium: t('design.options.shadow.medium'),
};
const DENSITY_LABELS: Record<(typeof DENSITIES)[number], string> = {
  compact: t('design.options.density.compact'),
  comfortable: t('design.options.density.comfortable'),
};

const optionsOf = <T extends string>(values: readonly T[], labels: Record<T, string>): SelectOption[] => values.map((value) => ({ value, label: labels[value] }));
const withInherit = (options: SelectOption[]): SelectOption[] => [{ value: INHERIT, label: t('design.options.inherit') }, ...options];

const FONT_OPTIONS = optionsOf(FONT_PAIRS, FONT_LABELS);
const SPACING_OPTIONS = optionsOf(SPACINGS, SPACING_LABELS);
const RADIUS_OPTIONS = optionsOf(RADII, RADIUS_LABELS);
const SHADOW_OPTIONS = optionsOf(SHADOWS, SHADOW_LABELS);
const DENSITY_OPTIONS = optionsOf(DENSITIES, DENSITY_LABELS);

const ColorField = ({ name, control, register, setValue, errors, disabled }: FieldsProps & { name: PaletteKey }) => {
  const value = useWatch({ control, name: `palette.${name}` });
  const error = errors.palette?.[name]?.message;
  const label = PALETTE_NAMES[name];
  const picked = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000';
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-xl bg-[var(--color-surface-subtle)] p-3">
      <FormField label={label} error={error}>
        <Input {...register(`palette.${name}`)} autoComplete="off" spellCheck={false} maxLength={7} disabled={disabled} className="font-mono" />
      </FormField>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="color"
          value={picked}
          disabled={disabled}
          aria-label={t('design.colorPicker', { name: label })}
          onChange={(event) => setValue(`palette.${name}`, event.target.value, { shouldDirty: true, shouldValidate: true })}
          className="h-11 w-11 cursor-pointer rounded-xl border border-[var(--color-border)] bg-transparent p-1 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <ContrastBadge hex={value} />
      </div>
    </div>
  );
};

const SelectField = ({ label, options, registration, disabled }: { label: string; options: SelectOption[]; registration: ReturnType<UseFormRegister<TokensFormValues>>; disabled: boolean }) => (
  <FormField label={label}>
    <Select {...registration} options={options} disabled={disabled} />
  </FormField>
);

/** Campos del borrador agrupados en secciones: paleta, tipografía y espacio, forma y densidad, y componentes. */
export const TokensFields = ({ control, register, setValue, errors, disabled }: FieldsProps) => (
  <div className="flex min-w-0 flex-col gap-5">
    <fieldset className="flex min-w-0 flex-col gap-3" disabled={disabled}>
      <legend className="text-base font-semibold">{t('design.sections.palette')}</legend>
      <p className="text-xs text-[var(--color-text-muted)]">{t('design.sections.paletteHint')}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {PALETTE_KEYS.map((name) => (
          <ColorField key={name} name={name} control={control} register={register} setValue={setValue} errors={errors} disabled={disabled} />
        ))}
      </div>
    </fieldset>

    <fieldset className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2" disabled={disabled}>
      <legend className="mb-3 text-base font-semibold">{t('design.sections.typography')}</legend>
      <SelectField label={t('design.fields.fontPair')} options={FONT_OPTIONS} registration={register('fontPair')} disabled={disabled} />
      <SelectField label={t('design.fields.spacing')} options={SPACING_OPTIONS} registration={register('spacing')} disabled={disabled} />
    </fieldset>

    <fieldset className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3" disabled={disabled}>
      <legend className="mb-3 text-base font-semibold">{t('design.sections.shape')}</legend>
      <SelectField label={t('design.fields.radius')} options={RADIUS_OPTIONS} registration={register('radius')} disabled={disabled} />
      <SelectField label={t('design.fields.shadow')} options={SHADOW_OPTIONS} registration={register('shadow')} disabled={disabled} />
      <SelectField label={t('design.fields.density')} options={DENSITY_OPTIONS} registration={register('density')} disabled={disabled} />
    </fieldset>

    <fieldset className="flex min-w-0 flex-col gap-3" disabled={disabled}>
      <legend className="text-base font-semibold">{t('design.sections.components')}</legend>
      <p className="text-xs text-[var(--color-text-muted)]">{t('design.sections.componentsHint')}</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {COMPONENT_KEYS.map((key) => (
          <div key={key} className="grid min-w-0 grid-cols-1 gap-2 rounded-xl bg-[var(--color-surface-subtle)] p-3 sm:grid-cols-2">
            <SelectField
              label={t('design.fields.componentRadius', { component: COMPONENT_NAMES[key] })}
              options={withInherit(RADIUS_OPTIONS)}
              registration={register(`components.${key}.radius`)}
              disabled={disabled}
            />
            <SelectField
              label={t('design.fields.componentDensity', { component: COMPONENT_NAMES[key] })}
              options={withInherit(DENSITY_OPTIONS)}
              registration={register(`components.${key}.density`)}
              disabled={disabled}
            />
          </div>
        ))}
      </div>
    </fieldset>
  </div>
);
