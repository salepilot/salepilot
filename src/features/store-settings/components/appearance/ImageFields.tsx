import React, { useRef, useState } from 'react';
import { Button, FormField, Icon, IconButton, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { IMAGE_ACCEPTED_TYPES, STORE_TEMPLATES, type StoreImageKind, type StoreSectionKey } from '@/shared/storefront-theme';
import type { StoreMediaAsset } from '../../api/useAppearanceImage';
import type { AppearanceImagesState } from '../../hooks/useAppearanceImages';
import { useAppearanceValue, validateAppearanceFields, type SettingsForm } from '../../hooks/useAppearanceValue';
import { MediaLibraryDialog } from './MediaLibraryDialog';

const ACCEPT = IMAGE_ACCEPTED_TYPES.join(',');
const FOCAL_STEPS = 100;
/** Imágenes que admite el inicio y la sección de la plantilla que las usa (el logo no depende de ninguna). */
const IMAGE_KIND_SECTION: Readonly<Record<StoreImageKind, StoreSectionKey | null>> = { logo: null, hero: 'hero', story: 'story' };
const IMAGE_KINDS: readonly StoreImageKind[] = ['logo', 'hero', 'story'];
const THUMBNAIL = 'h-16 w-24 shrink-0 rounded-lg border border-[var(--color-border-subtle)] object-cover';

interface ImageFieldsProps {
  form: SettingsForm;
  images: AppearanceImagesState;
  /** Imágenes que se editan aquí; por defecto todas las que admite la plantilla. */
  only?: readonly StoreImageKind[];
}

/** Logo, portada e imagen de la historia (según lo que admite la plantilla). Cada una exige texto alternativo. */
export const ImageFields: React.FC<ImageFieldsProps> = ({ form, images, only = IMAGE_KINDS }) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const inputs = useRef<Partial<Record<StoreImageKind, HTMLInputElement | null>>>({});
  const [libraryKind, setLibraryKind] = useState<StoreImageKind | null>(null);
  const sectionKeys = STORE_TEMPLATES[appearance.templateId].sections.map((section) => section.key);
  const kinds = only.filter((kind) => IMAGE_KIND_SECTION[kind] === null || sectionKeys.includes(IMAGE_KIND_SECTION[kind]));

  const setImage = (kind: StoreImageKind, patch: Partial<NonNullable<(typeof appearance)[StoreImageKind]>>) => {
    const current = appearance[kind];
    if (current) update({ ...appearance, [kind]: { ...current, ...patch } });
  };

  const chooseFromLibrary = (asset: StoreMediaAsset, focalX: number, focalY: number) => {
    if (libraryKind === null) return;
    const kind = libraryKind;
    const previous = appearance[kind];
    // Si había un archivo local esperando, se descarta: la biblioteca manda.
    images.remove(kind);
    form.setValue(
      `appearance.${kind}`,
      {
        url: asset.url,
        alt: previous?.alt ?? '',
        width: asset.width,
        height: asset.height,
        focalX,
        focalY,
      },
      { shouldDirty: true },
    );
    void validateAppearanceFields(form);
    setLibraryKind(null);
  };

  return (
    <section aria-label={t('storeSettings.appearanceImages.title')} className="space-y-4">
      <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.appearanceImages.hint')}</p>

      {kinds.map((kind) => {
        const image = appearance[kind];
        const name = t(`storeSettings.appearanceImages.${kind}`);
        const inputId = `appearance-image-${kind}`;
        const fileError = images.errors[kind];
        const altError = errors?.[kind]?.alt?.message;
        return (
          <fieldset key={kind} className="space-y-3 rounded-xl border border-[var(--color-border-subtle)] p-4">
            <legend className="px-1 text-sm font-medium text-[var(--color-text)]">{name}</legend>
            <input
              ref={(element) => {
                inputs.current[kind] = element;
              }}
              id={inputId}
              type="file"
              accept={ACCEPT}
              aria-label={name}
              tabIndex={-1}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) images.attach(kind, file);
              }}
            />
            <div className="flex flex-wrap items-center gap-3">
              {image ? (
                <img src={image.url} alt={t('storeSettings.appearanceImages.previewAlt', { name })} className={THUMBNAIL} />
              ) : (
                <span className={`${THUMBNAIL} flex items-center justify-center bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-subtle)]`}>
                  {t('storeSettings.appearanceImages.none')}
                </span>
              )}
              <Button type="button" size="sm" variant="outline" onClick={() => setLibraryKind(kind)}>
                <Icon name="Images" size={14} />
                <span>{image ? t('storeSettings.appearanceImages.replace') : t('storeSettings.appearanceImages.choose')}</span>
              </Button>
              {image && (
                <IconButton
                  aria-label={t('storeSettings.appearanceImages.remove', { name })}
                  variant="ghost"
                  icon={<Icon name="X" size={16} />}
                  onClick={() => images.remove(kind)}
                />
              )}
            </div>
            {kind === 'hero' && <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.appearanceImages.heroHint')}</p>}
            {fileError && (
              <p role="alert" className="text-sm text-[var(--color-danger-text)]">
                {fileError}
              </p>
            )}
            {images.pending[kind] && <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.appearanceImages.pending')}</p>}

            {image && (
              <>
                <FormField label={t('storeSettings.appearanceImages.alt', { name })} hint={t('storeSettings.appearanceImages.altHint')} error={altError} required>
                  <Input value={image.alt} onChange={(event) => setImage(kind, { alt: event.target.value })} />
                </FormField>
                {kind !== 'logo' && (
                  <div className={RESPONSIVE_GRID.form}>
                    <FormField label={t('storeSettings.appearanceImages.focalX', { name })}>
                      <input type="range" min={0} max={FOCAL_STEPS} value={Math.round(image.focalX * FOCAL_STEPS)} className="min-h-11 w-full accent-[var(--color-primary)]" onChange={(event) => setImage(kind, { focalX: Number(event.target.value) / FOCAL_STEPS })} />
                    </FormField>
                    <FormField label={t('storeSettings.appearanceImages.focalY', { name })}>
                      <input type="range" min={0} max={FOCAL_STEPS} value={Math.round(image.focalY * FOCAL_STEPS)} className="min-h-11 w-full accent-[var(--color-primary)]" onChange={(event) => setImage(kind, { focalY: Number(event.target.value) / FOCAL_STEPS })} />
                    </FormField>
                  </div>
                )}
              </>
            )}
          </fieldset>
        );
      })}

      {libraryKind !== null && (
        <MediaLibraryDialog
          isOpen
          kind={libraryKind}
          onClose={() => setLibraryKind(null)}
          onSelect={chooseFromLibrary}
          onUpload={() => {
            const kind = libraryKind;
            setLibraryKind(null);
            inputs.current[kind]?.click();
          }}
        />
      )}
    </section>
  );
};
