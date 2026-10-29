import React, { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Palette, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { FormField, Input, Select, Button } from '@/shared/ui';
import { storeThemeSchema } from '../model/validation';
import { meetsWcagAA } from '../model/contrast';
import { ThemeLivePreview } from './ThemeLivePreview';
import type { StoreThemeSettings } from '../api/types';

interface ThemeSectionProps {
  initialData: StoreThemeSettings;
  businessName: string;
  version: number;
  isReadOnly: boolean;
  isSaving: boolean;
  onSave: (data: StoreThemeSettings) => void;
  onDirtyChange: (isDirty: boolean) => void;
}

const PRESET_COLORS = [
  { name: 'Azul Marino', hex: '#0f172a' },
  { name: 'Índigo Real', hex: '#4338ca' },
  { name: 'Esmeralda', hex: '#065f46' },
  { name: 'Vino Tinto', hex: '#881337' },
  { name: 'Pizarra', hex: '#1e293b' },
  { name: 'Café Tostado', hex: '#451a03' },
];

export const ThemeSection: React.FC<ThemeSectionProps> = ({
  initialData,
  businessName,
  isReadOnly,
  isSaving,
  onSave,
  onDirtyChange,
}) => {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    reset,
    formState: { errors, isDirty },
  } = useForm<StoreThemeSettings>({
    resolver: zodResolver(storeThemeSchema),
    defaultValues: initialData,
  });

  const currentPrimaryColor = watch('primaryColor') || '#0f172a';
  const currentAccentColor = watch('accentColor') || '#2563eb';
  const currentTypography = watch('typography') || 'system';
  const currentLogoUrl = watch('logoUrl');

  const contrastResult = meetsWcagAA(currentPrimaryColor, '#ffffff');

  useEffect(() => {
    reset(initialData);
  }, [initialData, reset]);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const onSubmit = (data: StoreThemeSettings) => {
    if (!contrastResult.meetsNormalText) return;
    onSave(data);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--color-border)] pb-3">
        <h3 className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
          <Palette className="w-5 h-5 text-[var(--color-primary)]" aria-hidden="true" />
          Tema Visual y Marca
        </h3>
        <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
          Personaliza los colores principales y tipografía de tu tienda con validación automática de contraste WCAG AA.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form controls (7 cols) */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="lg:col-span-7 space-y-5"
          noValidate
          aria-label="Configuración de tema visual"
        >
          {/* Contrast Warning or Success Banner */}
          <div
            role="status"
            aria-live="polite"
            className={`p-3.5 rounded-xl border flex items-start gap-3 text-xs ${
              contrastResult.meetsNormalText
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-900/60 text-red-900 dark:text-red-200'
            }`}
          >
            {contrastResult.meetsNormalText ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <span className="font-bold">
                {contrastResult.meetsNormalText
                  ? `Contraste WCAG AA: ${contrastResult.ratio}:1 (Cumple)`
                  : `Contraste insuficiente (WCAG AA: ${contrastResult.ratio}:1 - No cumple)`}
              </span>
              <p className="text-[11px] mt-0.5 opacity-90">
                {contrastResult.meetsNormalText
                  ? 'El color seleccionado garantiza óptima legibilidad para botones y textos sobre fondos blancos.'
                  : 'El color seleccionado tiene bajo contraste (< 4.5:1) sobre blanco. El guardado está bloqueado hasta que elijas un color más oscuro.'}
              </p>
            </div>
          </div>

          {/* Color Presets */}
          <div>
            <label className="text-xs font-bold text-[var(--color-text)] block mb-1.5">
              Paletas Recomendadas Accesibles
            </label>
            <div className="flex flex-wrap gap-2">
              {PRESET_COLORS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => setValue('primaryColor', preset.hex, { shouldDirty: true, shouldValidate: true })}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                    currentPrimaryColor.toLowerCase() === preset.hex.toLowerCase()
                      ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/20 shadow-xs'
                      : 'border-[var(--color-border)] hover:bg-[var(--color-surface-hover)]'
                  }`}
                  aria-label={`Seleccionar color ${preset.name} (${preset.hex})`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Color Primario (Hex)"
              error={errors.primaryColor?.message}
              required
              hint="Color de botones principales, enlaces y encabezados"
            >
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={currentPrimaryColor}
                  disabled={isReadOnly}
                  onChange={(e) => setValue('primaryColor', e.target.value, { shouldDirty: true, shouldValidate: true })}
                  className="w-10 h-10 rounded-lg border border-[var(--color-border)] cursor-pointer p-0.5 bg-transparent"
                  aria-label="Selector visual de color primario"
                />
                <Input
                  {...register('primaryColor')}
                  disabled={isReadOnly}
                  placeholder="#0f172a"
                  className="font-mono text-xs"
                />
              </div>
            </FormField>

            <FormField
              label="Color de Acento (Hex)"
              error={errors.accentColor?.message}
              required
              hint="Color secundario para insignias y resaltados"
            >
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={currentAccentColor}
                  disabled={isReadOnly}
                  onChange={(e) => setValue('accentColor', e.target.value, { shouldDirty: true, shouldValidate: true })}
                  className="w-10 h-10 rounded-lg border border-[var(--color-border)] cursor-pointer p-0.5 bg-transparent"
                  aria-label="Selector visual de color de acento"
                />
                <Input
                  {...register('accentColor')}
                  disabled={isReadOnly}
                  placeholder="#2563eb"
                  className="font-mono text-xs"
                />
              </div>
            </FormField>
          </div>

          <FormField
            label="Tipografía de la Tienda"
            error={errors.typography?.message}
            required
            hint="Familia tipográfica optimizada para comercio web móvil y escritorio"
          >
            <Controller
              name="typography"
              control={control}
              render={({ field }) => (
                <Select {...field} disabled={isReadOnly} aria-label="Tipografía permitida">
                  <option value="system">Sistema (Nativa de cada dispositivo - Máximo rendimiento)</option>
                  <option value="inter">Inter (Moderna y neutra)</option>
                  <option value="roboto">Roboto (Limpia y estructurada)</option>
                  <option value="poppins">Poppins (Geométrica y contemporánea)</option>
                </Select>
              )}
            />
          </FormField>

          {!isReadOnly && (
            <div className="pt-2 flex justify-end">
              <Button
                type="submit"
                variant="primary"
                isLoading={isSaving}
                disabled={!isDirty || !contrastResult.meetsNormalText}
                aria-label="Guardar tema visual"
              >
                Guardar cambios
              </Button>
            </div>
          )}
        </form>

        {/* Live preview (5 cols) */}
        <div className="lg:col-span-5 bg-[var(--color-surface-subtle)] p-4 rounded-2xl border border-[var(--color-border)]">
          <ThemeLivePreview
            theme={{
              primaryColor: currentPrimaryColor,
              accentColor: currentAccentColor,
              typography: currentTypography,
              logoUrl: currentLogoUrl,
            }}
            businessName={businessName}
          />
        </div>
      </div>
    </div>
  );
};
