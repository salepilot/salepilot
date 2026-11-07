import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { createAppearanceForLayout, createAppearanceForTemplate } from '@/shared/storefront-theme';
import { Button, Dialog, Icon, IconButton } from '@/shared/ui';
import type { StoreSettings } from '../../../api/useStoreSettings';
import type { AppearanceImagesState } from '../../../hooks/useAppearanceImages';
import { useAppearanceValue, type SettingsForm } from '../../../hooks/useAppearanceValue';
import { isSameAppearance } from '../../../model/appearanceForm';

type PendingReset = 'template' | 'published' | null;

interface AppearanceRestoreActionsProps {
  form: SettingsForm;
  images: AppearanceImagesState;
  canEdit: boolean;
  /** Lo que ve hoy el público: sirve para «Volver a lo publicado». */
  publishedAppearance: StoreSettings['publishedAppearance'];
}

/**
 * «Volver a lo publicado» y «Restablecer plantilla»: acciones de historial, así que viven en la barra del editor junto a
 * deshacer y versiones. Son solo icono (44×44, con nombre accesible y tooltip); como descartan cambios, piden
 * confirmación en un diálogo con icono y texto.
 */
export const AppearanceRestoreActions: React.FC<AppearanceRestoreActionsProps> = ({ form, images, canEdit, publishedAppearance }) => {
  const { t } = useTranslation();
  const { appearance, update } = useAppearanceValue(form);
  const [pending, setPending] = useState<PendingReset>(null);
  const matchesPublished = isSameAppearance(appearance, publishedAppearance);

  const confirm = () => {
    images.reset();
    if (pending === 'published') {
      update(publishedAppearance);
    } else {
      const reset = appearance.layoutId
        ? createAppearanceForLayout(appearance.layoutId)
        : createAppearanceForTemplate(appearance.templateId);
      // Restablecer la plantilla no debe borrar el documento OS 2.0 que el negocio ya editó.
      update(appearance.document ? { ...reset, document: appearance.document } : reset);
    }
    setPending(null);
  };

  return (
    <>
      <IconButton
        size="sm"
        variant="ghost"
        aria-label={t('storeSettings.appearance.revertToPublished')}
        disabled={!canEdit || matchesPublished}
        onClick={() => setPending('published')}
        icon={<Icon name="CloudDownload" size={16} />}
      />
      <IconButton
        size="sm"
        variant="ghost"
        aria-label={t('storeSettings.appearance.reset')}
        disabled={!canEdit}
        onClick={() => setPending('template')}
        icon={<Icon name="RotateCcw" size={16} />}
      />

      <Dialog
        isOpen={pending !== null}
        onClose={() => setPending(null)}
        title={pending === 'published' ? t('storeSettings.appearance.revertTitle') : t('storeSettings.appearance.resetTitle')}
        description={pending === 'published' ? t('storeSettings.appearance.revertMessage') : t('storeSettings.appearance.resetMessage')}
        maxWidth="sm"
        dismissible={false}
      >
        <div className="flex gap-2 pt-2">
          <Button type="button" variant="danger" className="flex-1" onClick={confirm}>
            <Icon name={pending === 'published' ? 'CloudDownload' : 'RotateCcw'} size={16} />
            <span>{pending === 'published' ? t('storeSettings.appearance.revertConfirm') : t('storeSettings.appearance.resetConfirm')}</span>
          </Button>
          <Button type="button" variant="secondary" className="flex-1" onClick={() => setPending(null)}>
            <Icon name="X" size={16} />
            <span>{t('storeSettings.appearance.cancel')}</span>
          </Button>
        </div>
      </Dialog>
    </>
  );
};
