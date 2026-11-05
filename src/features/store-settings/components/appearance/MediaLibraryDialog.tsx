import React, { useState } from 'react';
import { Button, Dialog, ErrorState, FormField, Icon, Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { focalObjectPosition } from '@/shared/ui/commerce/atoms/appearanceImage.constants';
import type { StoreImageKind } from '@/shared/storefront-theme';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useAppearanceMediaLibrary, type StoreMediaAsset } from '../../api/useAppearanceImage';

const FOCAL_STEPS = 100;
const FOCAL_CENTER = 50;

interface MediaLibraryDialogProps {
  isOpen: boolean;
  kind: StoreImageKind | null;
  onClose: () => void;
  onSelect: (asset: StoreMediaAsset, focalX: number, focalY: number) => void;
  /** Cierra la biblioteca y abre el selector de archivos para subir una imagen nueva. */
  onUpload: () => void;
}

/**
 * Biblioteca de imágenes ya subidas. Deja elegir una y ajustar su encuadre antes de aplicarla;
 * la imagen no se vuelve a subir.
 */
export const MediaLibraryDialog: React.FC<MediaLibraryDialogProps> = ({ isOpen, kind, onClose, onSelect, onUpload }) => {
  const { t } = useTranslation();
  const library = useAppearanceMediaLibrary(isOpen && kind !== null);
  const [selected, setSelected] = useState<StoreMediaAsset | null>(null);
  const [focalX, setFocalX] = useState(FOCAL_CENTER);
  const [focalY, setFocalY] = useState(FOCAL_CENTER);

  if (kind === null) return null;

  const kindName = t(`storeSettings.appearanceImages.${kind}`);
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

        {selected && (
          <div className="space-y-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
            <div className="aspect-video overflow-hidden rounded-lg bg-[var(--color-surface-subtle)]">
              <img
                src={selected.url}
                alt=""
                className="h-full w-full object-cover"
                style={{ objectPosition: focalObjectPosition({ focalX: focalX / FOCAL_STEPS, focalY: focalY / FOCAL_STEPS }) }}
              />
            </div>
            <div className={RESPONSIVE_GRID.form}>
              <FormField label={t('storeSettings.appearanceImages.focalX', { name: kindName })}>
                <input
                  type="range"
                  min={0}
                  max={FOCAL_STEPS}
                  value={focalX}
                  className="min-h-11 w-full accent-[var(--color-primary)]"
                  onChange={(event) => setFocalX(Number(event.target.value))}
                />
              </FormField>
              <FormField label={t('storeSettings.appearanceImages.focalY', { name: kindName })}>
                <input
                  type="range"
                  min={0}
                  max={FOCAL_STEPS}
                  value={focalY}
                  className="min-h-11 w-full accent-[var(--color-primary)]"
                  onChange={(event) => setFocalY(Number(event.target.value))}
                />
              </FormField>
            </div>
          </div>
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
              if (selected) onSelect(selected, focalX / FOCAL_STEPS, focalY / FOCAL_STEPS);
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
