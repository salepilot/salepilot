import React from 'react';
import { Button, ColorInput, FormField, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { suggestAccessiblePrimary } from '@/shared/storefront-theme';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';

/** Color principal y acento opcional, con aviso de contraste y una sugerencia accesible a un clic. */
export const ColorFields: React.FC<{ form: SettingsForm; hideHeading?: boolean }> = ({ form, hideHeading = false }) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const { primary, accent } = appearance.colors;
  const primaryError = errors?.colors?.primary?.message;
  const suggestion = primaryError ? suggestAccessiblePrimary(primary) : null;
  const setColors = (colors: typeof appearance.colors) => update({ ...appearance, colors });

  return (
    <section aria-labelledby="appearance-colors" className="space-y-4">
      <div>
        <h3 id="appearance-colors" className={hideHeading ? 'sr-only' : 'text-base font-bold text-[var(--color-text)]'}>
          {t('storeSettings.appearanceColors.title')}
        </h3>
        <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceColors.hint')}</p>
      </div>

      {/* Dos columnas cuando el panel es ancho (consulta de contenedor), no según el viewport. */}
      <div className="space-y-4 @md:grid @md:grid-cols-2 @md:items-start @md:gap-x-6 @md:space-y-0">
      <div className="flex flex-wrap items-end gap-3">
        <FormField label={t('storeSettings.appearanceColors.primary')} hint={primary} error={primaryError} className="w-auto">
          <ColorInput value={primary} onChange={(event) => setColors({ primary: event.target.value, accent })} />
        </FormField>
        {suggestion && (
          <Button type="button" size="sm" variant="outline" onClick={() => setColors({ primary: suggestion, accent })}>
            <Icon name="WandSparkles" size={14} />
            <span>{t('storeSettings.appearanceColors.useSuggestion', { color: suggestion })}</span>
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        {accent === null ? (
          <Button type="button" size="sm" variant="outline" onClick={() => setColors({ primary, accent: primary })}>
            <Icon name="Plus" size={14} />
            <span>{t('storeSettings.appearanceColors.accent')}</span>
          </Button>
        ) : (
          <>
            <FormField label={t('storeSettings.appearanceColors.accent')} hint={accent} error={errors?.colors?.accent?.message} className="w-auto">
              <ColorInput value={accent} onChange={(event) => setColors({ primary, accent: event.target.value })} />
            </FormField>
            <Button type="button" size="sm" variant="outline" onClick={() => setColors({ primary, accent: null })}>
              <Icon name="X" size={14} />
              <span>{t('storeSettings.appearanceColors.clearAccent')}</span>
            </Button>
          </>
        )}
      </div>
      </div>
    </section>
  );
};
