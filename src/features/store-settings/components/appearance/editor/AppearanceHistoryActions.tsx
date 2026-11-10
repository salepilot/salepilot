import React, { useState } from 'react';
import { useMediaQuery } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { Button, Icon, IconButton, Sheet } from '@/shared/ui';
import type { StoreSettings } from '../../../api/useStoreSettings';
import type { AppearanceImagesState } from '../../../hooks/useAppearanceImages';
import type { SettingsForm } from '../../../hooks/useAppearanceValue';
import { AppearanceRestoreActions, useAppearanceRestore, type PendingReset } from './AppearanceRestoreActions';

/** Mismo punto de corte que el resto del editor: desde `lg` caben los iconos sueltos. */
const WIDE_QUERY = '(min-width: 1024px)';

interface AppearanceHistoryActionsProps {
  form: SettingsForm;
  images: AppearanceImagesState;
  canEdit: boolean;
  publishedAppearance: StoreSettings['publishedAppearance'];
  /** Abre la lista de versiones publicadas. */
  onVersions: () => void;
}

/**
 * Versiones y restauraciones del editor. Desde `lg` son tres iconos en la barra; por debajo de `lg` se reúnen en una
 * hoja «Más» para que la barra no ocupe varias filas en pantallas pequeñas. Se monta una sola vista a la vez.
 */
export const AppearanceHistoryActions: React.FC<AppearanceHistoryActionsProps> = ({
  form,
  images,
  canEdit,
  publishedAppearance,
  onVersions,
}) => {
  const { t } = useTranslation();
  const isWide = useMediaQuery(WIDE_QUERY);
  const [moreOpen, setMoreOpen] = useState(false);
  const restore = useAppearanceRestore({ form, images, publishedAppearance });

  // La hoja se cierra antes de abrir el diálogo o la lista de versiones: no se apilan dos capas modales.
  const fromSheet = (action: () => void) => () => {
    setMoreOpen(false);
    action();
  };
  const askRestore = (kind: PendingReset) => fromSheet(() => restore.request(kind));

  if (!canEdit) return null;

  return (
    <>
      {isWide ? (
        <>
          <IconButton
            size="sm"
            variant="ghost"
            aria-label={t('storeSettings.appearanceVersions.open')}
            onClick={onVersions}
            icon={<Icon name="History" size={16} />}
          />
          <AppearanceRestoreActions canEdit={canEdit} restore={restore} />
        </>
      ) : (
        <>
          <IconButton
            size="sm"
            variant="ghost"
            aria-label={t('storeSettings.appearanceEditor.moreActions')}
            aria-haspopup="dialog"
            onClick={() => setMoreOpen(true)}
            icon={<Icon name="Ellipsis" size={16} />}
          />
          <Sheet
            isOpen={moreOpen}
            onClose={() => setMoreOpen(false)}
            title={t('storeSettings.appearanceEditor.moreActionsTitle')}
            ariaLabel={t('storeSettings.appearanceEditor.moreActionsTitle')}
            position="bottom"
          >
            <div className="flex flex-col gap-2 p-4">
              <Button type="button" variant="outline" className="justify-start" onClick={fromSheet(onVersions)}>
                <Icon name="History" size={16} />
                <span>{t('storeSettings.appearanceVersions.open')}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="justify-start"
                disabled={restore.matchesPublished}
                onClick={askRestore('published')}
              >
                <Icon name="CloudDownload" size={16} />
                <span>{t('storeSettings.appearance.revertToPublished')}</span>
              </Button>
              <Button type="button" variant="outline" className="justify-start" onClick={askRestore('template')}>
                <Icon name="RotateCcw" size={16} />
                <span>{t('storeSettings.appearance.reset')}</span>
              </Button>
            </div>
          </Sheet>
        </>
      )}
      {restore.dialog}
    </>
  );
};
