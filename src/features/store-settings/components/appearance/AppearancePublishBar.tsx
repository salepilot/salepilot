import React, { useState } from 'react';
import { Button, Dialog, ErrorState, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { usePublishAppearance, type StoreSettings } from '../../api/useStoreSettings';
import { APPEARANCE_PUBLISH_DIRTY_ID } from '../../api/storeSettings.constants';
import { isSameAppearance } from '../../model/appearanceForm';

interface AppearancePublishBarProps {
  settings: StoreSettings;
  /** Hay cambios sin guardar: primero se guarda y luego se publica. */
  isDirty: boolean;
  onReset: () => void;
}

/** Estado de la apariencia (publicada o con cambios sin publicar), publicar y restablecer la plantilla. */
export const AppearancePublishBar: React.FC<AppearancePublishBarProps> = ({ settings, isDirty, onReset }) => {
  const { t } = useTranslation();
  const publish = usePublishAppearance();
  const [confirmReset, setConfirmReset] = useState(false);
  const [published, setPublished] = useState(false);
  const hasUnpublished = !isSameAppearance(settings.appearance, settings.publishedAppearance);

  const handlePublish = async () => {
    setPublished(false);
    try {
      await publish.mutateAsync();
      setPublished(true);
    } catch {
      // El error queda en publish.error y se muestra debajo.
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-[var(--color-text)]">
          {hasUnpublished ? t('storeSettings.appearance.statusPending') : t('storeSettings.appearance.statusPublished')}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setConfirmReset(true)}>
            <Icon name="RotateCcw" size={14} />
            <span>{t('storeSettings.appearance.reset')}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => void handlePublish()}
            isLoading={publish.isPending}
            disabled={isDirty || !hasUnpublished}
            aria-describedby={isDirty ? APPEARANCE_PUBLISH_DIRTY_ID : undefined}
          >
            <Icon name="Upload" size={14} />
            <span>{t('storeSettings.appearance.publish')}</span>
          </Button>
        </div>
      </div>

      {isDirty && (
        <p id={APPEARANCE_PUBLISH_DIRTY_ID} className="text-xs text-[var(--color-text-muted)]">
          {t('storeSettings.appearance.publishDirty')}
        </p>
      )}
      {published && !publish.error && (
        <p role="status" className="text-sm font-medium text-[var(--color-success-text)]">
          {t('storeSettings.appearance.publishedNotice')}
        </p>
      )}
      {publish.error && (
        <ErrorState
          title={t('storeSettings.appearance.publishError')}
          message={t('storeSettings.appearance.publishErrorMessage')}
          error={publish.error}
        />
      )}

      <Dialog
        isOpen={confirmReset}
        onClose={() => setConfirmReset(false)}
        title={t('storeSettings.appearance.resetTitle')}
        description={t('storeSettings.appearance.resetMessage')}
        maxWidth="sm"
        dismissible={false}
      >
        <div className="flex gap-2 pt-2">
          <Button
            type="button"
            variant="danger"
            className="flex-1"
            onClick={() => {
              onReset();
              setConfirmReset(false);
            }}
          >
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
