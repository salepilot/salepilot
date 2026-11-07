import React, { useState } from 'react';
import { Button, Dialog, ErrorState, Icon, Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useAppearanceMediaLibrary, type StoreMediaAsset, type StoreUploadKind } from '../../api/useAppearanceImage';

interface MediaLibraryDialogProps {
  isOpen: boolean;
  kind: StoreUploadKind | null;
  /** Nombre visible de lo que se elige; el editor OS 2.0 lo toma del schema de la sección. */
  label?: string;
  onClose: () => void;
  onSelect: (asset: StoreMediaAsset) => void;
  /** Cierra la biblioteca y abre el selector de archivos para subir una imagen nueva. */
  onUpload: () => void;
}

/**
 * Biblioteca de imágenes ya subidas. Deja elegir una; el recorte lo hace el editor de imagen
 * (ImageEditorDialog) y el resultado se sube como imagen nueva, sin tocar la original.
 */
export const MediaLibraryDialog: React.FC<MediaLibraryDialogProps> = ({ isOpen, kind, label, onClose, onSelect, onUpload }) => {
  const { t } = useTranslation();
  const library = useAppearanceMediaLibrary(isOpen && kind !== null);
  const [selected, setSelected] = useState<StoreMediaAsset | null>(null);

  if (kind === null) return null;

  const kindName =
    label ?? (kind === 'logo' || kind === 'hero' || kind === 'story' ? t(`storeSettings.appearanceImages.${kind}`) : t('storeSettings.appearanceImages.title'));
  const items = library.data ?? [];

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('storeSettings.appearanceImages.libraryTitle', { name: kindName })}
      description={t('storeSettings.appearanceImages.libraryHint')}
      maxWidth="lg"
    >
      <div className="space-y-4">
        <Button type="button" size="sm" variant="outline" onClick={onUpload}>
          <Icon name="Upload" size={14} />
          <span>{t('storeSettings.appearanceImages.upload')}</span>
        </Button>

        {library.isLoading && (
          <div role="status" aria-busy="true" className={RESPONSIVE_GRID.options}>
            <span className="sr-only">{t('storeSettings.appearanceImages.libraryLoading')}</span>
            {[1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        )}

        {library.error && (
          <ErrorState
            title={t('storeSettings.appearanceImages.libraryError')}
            message={t('storeSettings.appearanceImages.libraryErrorMessage')}
            error={library.error}
            onRetry={() => void library.refetch()}
          />
        )}

        {!library.isLoading && !library.error && items.length === 0 && (
          <p className="rounded-xl border border-dashed border-[var(--color-border)] p-6 text-center text-sm text-[var(--color-text-muted)]">
            {t('storeSettings.appearanceImages.libraryEmpty')}
          </p>
        )}

        {items.length > 0 && (
          <ul className={RESPONSIVE_GRID.options}>
            {items.map((asset) => {
              const isSelected = selected?.id === asset.id;
              return (
                <li key={asset.id}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelected(asset)}
                    className={`w-full overflow-hidden rounded-xl border text-left transition-shadow ${
                      isSelected
                        ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]'
                        : 'border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <img src={asset.url} alt="" loading="lazy" className="h-24 w-full object-cover" />
                    <span className="block truncate px-2 py-1.5 text-xs text-[var(--color-text-muted)]">{asset.fileName}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            <Icon name="X" size={16} />
            <span>{t('storeSettings.appearanceImages.libraryCancel')}</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={!selected}
            onClick={() => {
              if (selected) onSelect(selected);
            }}
          >
            <Icon name="Check" size={16} />
            <span>{t('storeSettings.appearanceImages.libraryUse')}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
