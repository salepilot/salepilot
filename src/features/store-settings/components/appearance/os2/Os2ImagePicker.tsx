import React, { useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import {
  Button,
  Icon,
  IconButton,
  ImageEditorDialog,
  type ImageEditPresetKey,
} from '@/shared/ui';
import {
  IMAGE_ACCEPTED_TYPES,
  IMAGE_MAX_BYTES,
  type StoreAppearanceImage,
} from '@/shared/storefront-theme';
import type { SchemaImagePickerProps } from '@/shared/storefront-theme';
import { useUploadAppearanceImage, type StoreUploadKind } from '../../../api/useAppearanceImage';
import { MediaLibraryDialog } from '../MediaLibraryDialog';

const ACCEPT = IMAGE_ACCEPTED_TYPES.join(',');
const FOCAL_CENTER = 0.5;
const THUMBNAIL = 'h-16 w-24 shrink-0 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] object-contain';

/** El recorte y el destino de subida dependen del uso de la imagen, no del formulario generado. */
const KIND_BY_SECTION: Readonly<Record<string, StoreUploadKind>> = {
  hero: 'hero',
  image_banner: 'banner',
  image_text: 'story',
  partners: 'partner',
};

const PRESET_BY_SECTION: Readonly<Record<string, ImageEditPresetKey>> = {
  hero: 'hero',
  image_banner: 'banner',
  image_text: 'story',
  partners: 'partner',
};

const DEFAULT_KIND: StoreUploadKind = 'banner';
const DEFAULT_PRESET: ImageEditPresetKey = 'banner';

/**
 * Adaptador entre el campo `image_picker` del schema y la biblioteca de medios existente. La subida es
 * inmediata: la URL guardada en el documento sirve igual para la vista previa, el borrador y la tienda.
 */
export const Os2ImagePicker: React.FC<SchemaImagePickerProps> = ({
  label,
  value,
  onChange,
  disabled,
  sectionType,
}) => {
  const { t } = useTranslation();
  const upload = useUploadAppearanceImage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [editing, setEditing] = useState<{ source: File | string } | null>(null);
  const [fileError, setFileError] = useState('');
  const kind = KIND_BY_SECTION[sectionType] ?? DEFAULT_KIND;
  const preset = PRESET_BY_SECTION[sectionType] ?? DEFAULT_PRESET;

  const chooseFile = (file: File) => {
    if (!IMAGE_ACCEPTED_TYPES.includes(file.type)) {
      setFileError(t('storeSettings.os2.imageFileType'));
      return;
    }
    if (file.size === 0 || file.size > IMAGE_MAX_BYTES) {
      setFileError(t('storeSettings.os2.imageFileSize'));
      return;
    }
    setFileError('');
    setEditing({ source: file });
  };

  const apply = async (file: File) => {
    setEditing(null);
    try {
      const uploaded = await upload.mutateAsync({ file, kind });
      const next: StoreAppearanceImage = {
        url: uploaded.url,
        alt: value?.alt ?? '',
        width: uploaded.width,
        height: uploaded.height,
        focalX: FOCAL_CENTER,
        focalY: FOCAL_CENTER,
      };
      onChange(next);
    } catch {
      // El error queda en upload.error y se muestra bajo el control.
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        aria-label={label}
        tabIndex={-1}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) chooseFile(file);
        }}
      />

      <div className="flex flex-wrap items-center gap-3">
        {value ? (
          <img src={value.url} alt={t('storeSettings.os2.imagePreview', { name: label })} className={THUMBNAIL} />
        ) : (
          <span className={`${THUMBNAIL} flex items-center justify-center text-xs text-[var(--color-text-subtle)]`}>
            {t('storeSettings.os2.imageNone')}
          </span>
        )}
        <Button
          type="button"
          size="sm"
          variant="outline"
          isLoading={upload.isPending}
          disabled={disabled}
          onClick={() => setLibraryOpen(true)}
        >
          <Icon name="Images" size={14} />
          <span>{t(value ? 'storeSettings.os2.imageReplace' : 'storeSettings.os2.imageChoose')}</span>
        </Button>
        {value && (
          <IconButton
            aria-label={t('storeSettings.os2.imageEdit', { name: label })}
            variant="ghost"
            disabled={disabled || upload.isPending}
            icon={<Icon name="Crop" size={16} />}
            onClick={() => setEditing({ source: value.url })}
          />
        )}
        {value && (
          <IconButton
            aria-label={t('storeSettings.os2.imageRemove', { name: label })}
            variant="ghost"
            disabled={disabled || upload.isPending}
            icon={<Icon name="X" size={16} />}
            onClick={() => {
              setFileError('');
              onChange(null);
            }}
          />
        )}
      </div>

      <p role="status" className="sr-only">
        {upload.isPending ? t('storeSettings.os2.imageUploading') : ''}
      </p>

      {fileError && (
        <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
          {fileError}
        </p>
      )}
      {upload.error && (
        <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
          {t('storeSettings.os2.imageUploadError')}
        </p>
      )}

      <ImageEditorDialog
        isOpen={editing !== null}
        preset={preset}
        source={editing?.source ?? null}
        name={label}
        maxBytes={IMAGE_MAX_BYTES}
        onCancel={() => setEditing(null)}
        onApply={(file) => void apply(file)}
      />

      <MediaLibraryDialog
        isOpen={libraryOpen}
        kind={kind}
        label={label}
        onClose={() => setLibraryOpen(false)}
        onSelect={(asset) => {
          setLibraryOpen(false);
          setEditing({ source: asset.url });
        }}
        onUpload={() => {
          setLibraryOpen(false);
          inputRef.current?.click();
        }}
      />
    </div>
  );
};
