import React from 'react';
import { ErrorState } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { createAppearanceForTemplate } from '@/shared/storefront-theme';
import type { StoreSettings } from '../../api/useStoreSettings';
import type { AppearanceImagesState } from '../../hooks/useAppearanceImages';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';
import { AppearancePreview } from './AppearancePreview';
import { AppearancePublishBar } from './AppearancePublishBar';
import { ColorFields } from './ColorFields';
import { ContentFields } from './ContentFields';
import { FontAndShapeFields } from './FontAndShapeFields';
import { ImageFields } from './ImageFields';
import { SectionToggles } from './SectionToggles';
import { TemplatePicker } from './TemplatePicker';

interface AppearanceSectionProps {
  form: SettingsForm;
  images: AppearanceImagesState;
  settings: StoreSettings;
  isDirty: boolean;
}

/**
 * Pestaña «Apariencia»: plantilla, colores, tipografía, secciones, textos e imágenes de la tienda. Todo se guarda
 * con el único «Guardar» de «Mi tienda» (borrador) y se publica aparte; la tienda pública solo ve lo publicado.
 */
export const AppearanceSection: React.FC<AppearanceSectionProps> = ({ form, images, settings, isDirty }) => {
  const { t } = useTranslation();
  const { appearance, update } = useAppearanceValue(form);

  const resetTemplate = () => {
    images.reset();
    update(createAppearanceForTemplate(appearance.templateId));
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-bold text-[var(--color-text)]">{t('storeSettings.appearance.title')}</h2>
        <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearance.intro')}</p>
      </div>

      <AppearancePublishBar settings={settings} isDirty={isDirty} onReset={resetTemplate} />
      <AppearancePreview form={form} />
      <TemplatePicker form={form} />
      <ColorFields form={form} />
      <FontAndShapeFields form={form} />
      <SectionToggles form={form} />
      <ContentFields form={form} />
      <ImageFields form={form} images={images} />

      {images.uploadError && (
        <ErrorState
          title={t('storeSettings.appearance.uploadError')}
          message={t('storeSettings.appearance.uploadErrorMessage')}
          error={images.uploadError}
        />
      )}
    </div>
  );
};
