import React, { useRef, useState } from 'react';
import { Button, Icon, IconButton, ImageEditorDialog } from '@/shared/ui';
import { AssistantAvatar } from '@/shared/ui/commerce/molecules/AssistantAvatar';
import { useTranslation } from '@/shared/i18n';
import { IMAGE_ACCEPTED_TYPES, IMAGE_MAX_BYTES } from '@/shared/storefront-theme';
import { useUploadAppearanceImage } from '../api/useAppearanceImage';
import type { StoreSettingsFormState } from '../hooks/useStoreSettingsForm';
import { MediaLibraryDialog } from './appearance/MediaLibraryDialog';

const ACCEPT = IMAGE_ACCEPTED_TYPES.join(',');
/** El servidor guarda la imagen del asesor como logo; el editor la deja cuadrada porque se muestra en un círculo. */
const UPLOAD_KIND = 'logo';
const EDITOR_PRESET = 'avatar';

/**
 * Imagen del asesor. Se elige de la biblioteca de la tienda o se sube una nueva; la URL queda en el formulario
 * y se guarda con el resto de los ajustes. Sin imagen, la tienda usa el logo cuadrado o un icono de mensaje.
 */
export const AssistantAvatarField: React.FC<{ form: StoreSettingsFormState['form']; disabled: boolean }> = ({
  form,
  disabled,
}) => {
  const { t } = useTranslation();
  const fileInput = useRef<HTMLInputElement>(null);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Foto que se está editando antes de usarla: archivo nuevo, foto de la biblioteca o la imagen actual. */
  const [editing, setEditing] = useState<File | string | null>(null);
  const upload = useUploadAppearanceImage();
  const url = form.watch('assistantAvatarUrl');
  const fieldError = form.formState.errors.assistantAvatarUrl?.message;

  const setUrl = (value: string) => form.setValue('assistantAvatarUrl', value, { shouldDirty: true });

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!IMAGE_ACCEPTED_TYPES.includes(file.type)) {
      setError(t('storeSettings.form.assistantAvatarErrType'));
      return;
    }
    if (file.size === 0 || file.size > IMAGE_MAX_BYTES) {
      setError(t('storeSettings.form.assistantAvatarErrSize'));
      return;
    }
    setError(null);
    setEditing(file);
  };

  /** El recorte ya cabe en el límite de peso: se sube como imagen nueva, sin tocar la original. */
  const handleApply = (file: File) => {
    setEditing(null);
    setError(null);
    upload.mutate(
      { file, kind: UPLOAD_KIND },
      {
        onSuccess: (uploaded) => setUrl(uploaded.url),
        onError: () => setError(t('storeSettings.form.assistantAvatarErrUpload')),
      },
    );
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-[var(--color-text)]">{t('storeSettings.form.assistantAvatar')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <AssistantAvatar src={url || null} alt={t('storeSettings.form.assistantAvatarPreviewAlt')} presence={false} />
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT}
          aria-label={t('storeSettings.form.assistantAvatar')}
          tabIndex={-1}
          className="sr-only"
          onChange={handleFile}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || upload.isPending}
          onClick={() => setIsLibraryOpen(true)}
        >
          <Icon name="Images" size={14} />
          <span>{url ? t('storeSettings.form.assistantAvatarReplace') : t('storeSettings.form.assistantAvatarChoose')}</span>
        </Button>
        {url && (
          <div className="flex items-center">
            <IconButton
              aria-label={t('storeSettings.form.assistantAvatarEdit')}
              variant="ghost"
              icon={<Icon name="Crop" size={16} />}
              disabled={disabled || upload.isPending}
              onClick={() => setEditing(url)}
            />
            <IconButton
              aria-label={t('storeSettings.form.assistantAvatarRemove')}
              variant="ghost"
              icon={<Icon name="X" size={16} />}
              disabled={disabled || upload.isPending}
              onClick={() => setUrl('')}
            />
          </div>
        )}
      </div>
      <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.form.assistantAvatarHint')}</p>
      {upload.isPending && (
        <p role="status" className="text-xs text-[var(--color-text-muted)]">
          {t('storeSettings.form.assistantAvatarUploading')}
        </p>
      )}
      {(error || fieldError) && (
        <p role="alert" className="text-sm text-[var(--color-danger-text)]">
          {error ?? fieldError}
        </p>
      )}

      <ImageEditorDialog
        isOpen={editing !== null}
        preset={EDITOR_PRESET}
        source={editing}
        name={t('storeSettings.form.assistantAvatarName')}
        maxBytes={IMAGE_MAX_BYTES}
        onCancel={() => setEditing(null)}
        onApply={handleApply}
      />

      <MediaLibraryDialog
        isOpen={isLibraryOpen}
        kind={UPLOAD_KIND}
        label={t('storeSettings.form.assistantAvatar')}
        onClose={() => setIsLibraryOpen(false)}
        onSelect={(asset) => {
          setEditing(asset.url);
          setIsLibraryOpen(false);
        }}
        onUpload={() => {
          setIsLibraryOpen(false);
          fileInput.current?.click();
        }}
      />
    </div>
  );
};
