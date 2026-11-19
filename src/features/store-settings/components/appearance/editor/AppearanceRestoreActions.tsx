import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { createAppearanceForLayout, createAppearanceForTemplate } from '@/shared/storefront-theme';
import { Button, Dialog, Icon, IconButton } from '@/shared/ui';
import type { StoreSettings } from '../../../api/useStoreSettings';
import type { AppearanceImagesState } from '../../../hooks/useAppearanceImages';
import { useAppearanceValue, type SettingsForm } from '../../../hooks/useAppearanceValue';
import { isSameAppearance } from '../../../model/appearanceForm';

export type PendingReset = 'template' | 'published';

interface AppearanceRestoreOptions {
  form: SettingsForm;
  images: AppearanceImagesState;
  /** Lo que ve hoy el público: sirve para «Volver a lo publicado». */
  publishedAppearance: StoreSettings['publishedAppearance'];
}

/**
 * Lógica de «Volver a lo publicado» y «Restablecer plantilla», con su diálogo de confirmación. La comparten la fila
 * de iconos (desde `lg`) y la hoja «Más» (por debajo de `lg`): el diálogo vive fuera de la hoja para que siga
 * abierto cuando la hoja se cierra.
 */
export const useAppearanceRestore = ({ form, images, publishedAppearance }: AppearanceRestoreOptions) => {
  const { t } = useTranslation();
  const { appearance, update } = useAppearanceValue(form);
  const [pending, setPending] = useState<PendingReset | null>(null);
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

  const dialog = (
    <Dialog
      isOpen={pending !== null}
      onClose={() => setPending(null)}
      title={pending === 'published' ? t('storeSettings.appearance.revertTitle') : t('storeSettings.appearance.resetTitle')}
      description={pending === 'published' ? t('storeSettings.appearance.revertMessage') : t('storeSettings.appearance.resetMessage')}
      maxWidth="sm"
      dismissible={false}
    >
      <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
        <Button type="button" variant="secondary" onClick={() => setPending(null)}>
          <Icon name="X" size={16} />
          <span>{t('storeSettings.appearance.cancel')}</span>
        </Button>
        <Button type="button" variant="danger" onClick={confirm}>
          <Icon name={pending === 'published' ? 'CloudDownload' : 'RotateCcw'} size={16} />
          <span>{pending === 'published' ? t('storeSettings.appearance.revertConfirm') : t('storeSettings.appearance.resetConfirm')}</span>
        </Button>
      </div>
    </Dialog>
  );

  return { matchesPublished, request: setPending, dialog };
};

interface AppearanceRestoreActionsProps {
  canEdit: boolean;
  restore: ReturnType<typeof useAppearanceRestore>;
}

/**
 * Acciones de historial en la barra del editor desde `lg`: solo icono (44×44, con nombre accesible y tooltip). Como
 * descartan cambios, piden confirmación en un diálogo con icono y texto.
 */
export const AppearanceRestoreActions: React.FC<AppearanceRestoreActionsProps> = ({ canEdit, restore }) => {
  const { t } = useTranslation();
  return (
    <>
      <IconButton
        size="sm"
        variant="ghost"
        aria-label={t('storeSettings.appearance.revertToPublished')}
        disabled={!canEdit || restore.matchesPublished}
        onClick={() => restore.request('published')}
        icon={<Icon name="CloudDownload" size={16} />}
      />
      <IconButton
        size="sm"
        variant="ghost"
        aria-label={t('storeSettings.appearance.reset')}
        disabled={!canEdit}
        onClick={() => restore.request('template')}
        icon={<Icon name="RotateCcw" size={16} />}
      />
    </>
  );
};
