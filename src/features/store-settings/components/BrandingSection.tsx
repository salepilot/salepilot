import React, { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Palette } from 'lucide-react';
import { ApiError } from '@/shared/api';
import { Button, ErrorState, FormField, Icon, Input, Select, Skeleton } from '@/shared/ui';
import { StoreThemeProvider } from '@/shared/theme';
import { DEFAULT_PRIMARY_COLOR, DEFAULT_SECONDARY_COLOR } from '@/shared/theme/theme.constants';
import { validateHexColor, validateHttpsUrl, getAccessibleTextColor } from '@/shared/theme/tenant';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import {
  useSaveStoreBranding,
  useStoreBranding,
  type BrandingTypography,
  type StoreBranding,
  type StoreBrandingUpdate,
} from '../api/useStoreBranding';

type Translate = (key: TranslationKey) => string;

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const HTTPS_URL = /^https:\/\/\S+$/i;
const TYPOGRAPHIES: readonly BrandingTypography[] = ['system', 'inter', 'roboto', 'poppins'];

const createSchema = (t: Translate) =>
  z.object({
    primaryColor: z.string().trim().regex(HEX_COLOR, t('storeSettings.branding.errHex')),
    accentColor: z.string().trim().regex(HEX_COLOR, t('storeSettings.branding.errHex')),
    typography: z.enum(['system', 'inter', 'roboto', 'poppins']),
    logoUrl: z
      .string()
      .trim()
      .refine((value) => value === '' || HTTPS_URL.test(value), t('storeSettings.branding.errLogoUrl')),
  });

type FormValues = z.infer<ReturnType<typeof createSchema>>;

const toFormValues = (branding: StoreBranding): FormValues => ({
  primaryColor: branding.tokens.primaryColor,
  accentColor: branding.tokens.accentColor,
  typography: branding.tokens.typography,
  logoUrl: branding.tokens.logoUrl ?? '',
});

const toUpdate = (values: FormValues, version: number): StoreBrandingUpdate => ({
  version,
  tokens: {
    primaryColor: values.primaryColor,
    accentColor: values.accentColor,
    typography: values.typography,
    logoUrl: values.logoUrl === '' ? null : values.logoUrl,
  },
});

/** El input nativo de color exige #rrggbb; un hex de 3 dígitos se expande y uno inválido cae al valor por defecto. */
const toColorInputValue = (value: string, fallback: string): string => {
  const valid = validateHexColor(value);
  if (!valid) return fallback;
  if (valid.length === 4) {
    const [red, green, blue] = valid.slice(1).split('');
    return `#${red}${red}${green}${green}${blue}${blue}`.toLowerCase();
  }
  return valid.toLowerCase();
};

const TYPOGRAPHY_LABEL_KEYS: Record<BrandingTypography, TranslationKey> = {
  system: 'storeSettings.branding.font.system',
  inter: 'storeSettings.branding.font.inter',
  roboto: 'storeSettings.branding.font.roboto',
  poppins: 'storeSettings.branding.font.poppins',
};

const typographyOptions = (t: Translate) =>
  TYPOGRAPHIES.map((font) => ({
    value: font,
    label: t(TYPOGRAPHY_LABEL_KEYS[font]),
  }));

interface BrandingFormProps {
  storeId: string;
  branding: StoreBranding;
  canEdit: boolean;
  onReload: () => void;
}

const BrandingForm: React.FC<BrandingFormProps> = ({ storeId, branding, canEdit, onReload }) => {
  const { t } = useTranslation();
  const save = useSaveStoreBranding(storeId);
  const [saved, setSaved] = useState(false);

  const schema = useMemo(() => createSchema(t), [t]);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(branding),
  });

  // Tras guardar (o recargar) el formulario parte de lo que devolvió el servidor.
  useEffect(() => {
    reset(toFormValues(branding));
  }, [branding, reset]);

  const values = useWatch({ control });
  const primaryColor = values.primaryColor ?? '';
  const accentColor = values.accentColor ?? '';
  const logoUrl = validateHttpsUrl(values.logoUrl);
  const typography = values.typography ?? 'system';

  const onSubmit = async (formValues: FormValues) => {
    setSaved(false);
    try {
      await save.mutateAsync(toUpdate(formValues, branding.version));
      setSaved(true);
    } catch {
      // El error se muestra abajo desde save.error.
    }
  };

  const isConflict = save.error instanceof ApiError && save.error.code === 'version_conflict';

  const colorField = (
    name: 'primaryColor' | 'accentColor',
    label: TranslationKey,
    hint: TranslationKey,
    fallback: string,
    pickerLabel: TranslationKey,
  ) => (
    <div className="space-y-2">
      <FormField label={t(label)} hint={t(hint)} error={errors[name]?.message} required>
        <Input id={name} {...register(name)} placeholder={t('storeSettings.branding.hexPlaceholder')} autoComplete="off" spellCheck={false} />
      </FormField>
      <div className="flex items-center gap-2.5">
        <input
          type="color"
          aria-label={t(pickerLabel)}
          value={toColorInputValue(values[name] ?? '', fallback)}
          onChange={(event) =>
            setValue(name, event.target.value.toUpperCase(), { shouldDirty: true, shouldValidate: true })
          }
          className="w-12 h-11 rounded-xl border border-[var(--color-border)] cursor-pointer p-1 bg-[var(--color-surface)]"
        />
        <span className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.branding.pickerHint')}</span>
      </div>
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
          <Icon icon={Palette} size="md" variant="primary" aria-hidden="true" className="shrink-0" />
          {t('storeSettings.branding.title')}
        </h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.branding.subtitle')}</p>
      </div>

      <fieldset disabled={!canEdit} className="min-w-0 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-5">
          {colorField(
            'primaryColor',
            'storeSettings.branding.primaryColor',
            'storeSettings.branding.primaryColorHint',
            DEFAULT_PRIMARY_COLOR,
            'storeSettings.branding.primaryPicker',
          )}
          {colorField(
            'accentColor',
            'storeSettings.branding.accentColor',
            'storeSettings.branding.accentColorHint',
            DEFAULT_SECONDARY_COLOR,
            'storeSettings.branding.accentPicker',
          )}

          <FormField
            label={t('storeSettings.branding.typography')}
            hint={t('storeSettings.branding.typographyHint')}
            error={errors.typography?.message}
          >
            <Select id="typography" {...register('typography')} options={typographyOptions(t)} />
          </FormField>

          <FormField
            label={t('storeSettings.branding.logoUrl')}
            hint={t('storeSettings.branding.logoUrlHint')}
            error={errors.logoUrl?.message}
          >
            <Input
              id="logoUrl"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder={t('storeSettings.branding.logoPlaceholder')}
              {...register('logoUrl')}
            />
          </FormField>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[var(--color-text)]">{t('storeSettings.branding.previewTitle')}</h3>
          <StoreThemeProvider
            theme={{
              primaryColor: validateHexColor(primaryColor) ?? undefined,
              accentColor: validateHexColor(accentColor) ?? undefined,
              typography,
              logoUrl: logoUrl ?? undefined,
            }}
            className="rounded-2xl border border-[var(--color-border)] bg-white overflow-hidden"
          >
            <div className="p-5 space-y-4" style={{ fontFamily: 'var(--font-family)' }}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={t('storeSettings.branding.previewLogoAlt')}
                      className="h-9 w-auto max-w-[160px] object-contain"
                    />
                  ) : (
                    <span className="font-extrabold text-base text-[var(--primary-color)] truncate">
                      {t('storeSettings.branding.previewStoreName')}
                    </span>
                  )}
                </div>
                <span
                  className="text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0"
                  style={{
                    backgroundColor: 'var(--secondary-color)',
                    color: getAccessibleTextColor(validateHexColor(accentColor) ?? DEFAULT_SECONDARY_COLOR),
                  }}
                >
                  {t('storeSettings.branding.previewBadge')}
                </span>
              </div>

              <div className="space-y-1.5">
                <p className="text-lg font-extrabold text-[var(--primary-color)]">
                  {t('storeSettings.branding.previewHeading')}
                </p>
                <p className="text-xs text-slate-600">{t('storeSettings.branding.previewText')}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="inline-flex min-h-[38px] items-center justify-center px-4 rounded-xl text-xs font-bold bg-[var(--primary-color)] text-[var(--primary-color-contrast)]">
                  {t('storeSettings.branding.previewButton')}
                </span>
                <span className="inline-flex min-h-[38px] items-center justify-center px-4 rounded-xl text-xs font-bold border border-[var(--secondary-color)] text-slate-700">
                  {t('storeSettings.branding.previewSecondary')}
                </span>
              </div>
            </div>
          </StoreThemeProvider>
          <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.branding.previewHint')}</p>
        </div>
      </fieldset>

      {save.error && (
        <ErrorState
          title={isConflict ? t('storeSettings.branding.conflictTitle') : t('storeSettings.branding.saveError')}
          message={isConflict ? t('storeSettings.branding.conflictMessage') : t('storeSettings.branding.saveErrorMessage')}
          error={save.error}
          {...(isConflict ? { onRetry: onReload } : {})}
        />
      )}

      {saved && !save.error && !isDirty && (
        <p role="status" className="text-sm font-medium text-emerald-700">
          {t('storeSettings.branding.saved')}
        </p>
      )}

      {canEdit && (
        <Button type="submit" variant="primary" isLoading={save.isPending} disabled={!isDirty}>
          {t('storeSettings.branding.save')}
        </Button>
      )}
    </form>
  );
};

interface BrandingSectionProps {
  /** Identificador de la tienda (tenant activo). */
  storeId: string | null;
  canEdit: boolean;
}

/**
 * Configuración de identidad visual de la tienda. Los cambios se previsualizan en el acto
 * (contenedor aislado con variables CSS) y se confirman con PUT /stores/{store_id}/branding.
 */
export const BrandingSection: React.FC<BrandingSectionProps> = ({ storeId, canEdit }) => {
  const { t } = useTranslation();
  const { data, error, isLoading, refetch } = useStoreBranding(storeId);

  if (isLoading) {
    return (
      <div className="space-y-4" role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !data || !storeId) {
    return (
      <ErrorState
        title={t('storeSettings.branding.loadError')}
        message={t('storeSettings.branding.loadErrorMessage')}
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  return <BrandingForm storeId={storeId} branding={data} canEdit={canEdit} onReload={() => void refetch()} />;
};
