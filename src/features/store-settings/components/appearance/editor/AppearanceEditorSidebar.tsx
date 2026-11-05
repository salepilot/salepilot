import React, { useState } from 'react';
import { AlertBanner, Button, Dialog, ErrorState, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { createAppearanceForTemplate } from '@/shared/storefront-theme';
import type { AppearanceImagesState } from '../../../hooks/useAppearanceImages';
import { useAppearanceValue, type SettingsForm } from '../../../hooks/useAppearanceValue';
import { ColorFields } from '../ColorFields';
import { ContentFields } from '../ContentFields';
import { FontAndShapeFields } from '../FontAndShapeFields';
import { ImageFields } from '../ImageFields';
import { SectionToggles } from '../SectionToggles';
import { TemplatePicker } from '../TemplatePicker';

interface AppearanceEditorSidebarProps {
  form: SettingsForm;
  images: AppearanceImagesState;
  canEdit: boolean;
  isDirty: boolean;
  saved: boolean;
  /** Error de guardado o de publicación ya traducido y con su reintento. */
  errorNotice?: React.ReactNode;
}

/**
 * Controles del editor. Todo se edita en memoria y la vista previa responde al instante;
 * nada viaja al servidor hasta pulsar «Guardar borrador».
 */
export const AppearanceEditorSidebar: React.FC<AppearanceEditorSidebarProps> = ({
  form,
  images,
  canEdit,
  isDirty,
  saved,
  errorNotice,
}) => {
  const { t } = useTranslation();
  const { appearance, update } = useAppearanceValue(form);
  const [confirmReset, setConfirmReset] = useState(false);

  const resetTemplate = () => {
    images.reset();
    update(createAppearanceForTemplate(appearance.templateId));
    setConfirmReset(false);
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <h2 className="sr-only">{t('storeSettings.appearanceEditor.settingsTitle')}</h2>

      <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.appearanceEditor.hint')}</p>

      {!canEdit && <AlertBanner variant="warning" title={t('storeSettings.appearanceEditor.readOnly')} />}

      {errorNotice}

      {saved && !isDirty && (
        <p role="status" className="text-sm font-medium text-[var(--color-success-text)]">
          {t('storeSettings.appearanceEditor.savedNotice')}
        </p>
      )}

      {isDirty && (
        <p role="status" className="text-sm font-medium text-[var(--color-warning-text)]">
          {t('storeSettings.appearanceEditor.unsaved')}
        </p>
      )}

      {images.uploadError && (
        <ErrorState
          title={t('storeSettings.appearance.uploadError')}
          message={t('storeSettings.appearance.uploadErrorMessage')}
          error={images.uploadError}
        />
      )}

      <TemplatePicker form={form} />
      <div className="border-t border-[var(--color-border-subtle)]" />
      <ColorFields form={form} />
      <div className="border-t border-[var(--color-border-subtle)]" />
      <FontAndShapeFields form={form} />
      <div className="border-t border-[var(--color-border-subtle)]" />
      <SectionToggles form={form} canEdit={canEdit} />
      <div className="border-t border-[var(--color-border-subtle)]" />
      <ContentFields form={form} />
      <div className="border-t border-[var(--color-border-subtle)]" />
      <ImageFields form={form} images={images} />

      <div className="border-t border-[var(--color-border-subtle)] pt-4">
        <Button type="button" size="sm" variant="outline" onClick={() => setConfirmReset(true)}>
          <Icon name="RotateCcw" size={14} />
          <span>{t('storeSettings.appearance.reset')}</span>
        </Button>
      </div>

      <Dialog
        isOpen={confirmReset}
        onClose={() => setConfirmReset(false)}
        title={t('storeSettings.appearance.resetTitle')}
        description={t('storeSettings.appearance.resetMessage')}
        maxWidth="sm"
        dismissible={false}
      >
        <div className="flex gap-2 pt-2">
          <Button type="button" variant="danger" className="flex-1" onClick={resetTemplate}>
            <Icon name="RotateCcw" size={16} />
            <span>{t('storeSettings.appearance.resetConfirm')}</span>
          </Button>
          <Button type="button" variant="secondary" className="flex-1" onClick={() => setConfirmReset(false)}>
            <Icon name="X" size={16} />
            <span>{t('storeSettings.appearance.cancel')}</span>
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
