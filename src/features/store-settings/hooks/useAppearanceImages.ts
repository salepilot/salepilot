import { useCallback, useEffect, useRef, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from '@/shared/i18n';
import { IMAGE_ACCEPTED_TYPES, IMAGE_MAX_BYTES, type StoreImageKind } from '@/shared/storefront-theme';
import { useUploadAppearanceImage } from '../api/useAppearanceImage';
import type { StoreSettingsFormValues } from '../model/storeSettingsForm';
import { validateAppearanceFields } from './useAppearanceValue';

const FOCAL_CENTER = 0.5;
/** Mientras la imagen no se sube, el servidor aún no ha leído sus dimensiones reales. */
const PENDING_SIZE = { width: 1600, height: 900 } as const;

type PendingFiles = Partial<Record<StoreImageKind, File>>;
type ImageErrors = Partial<Record<StoreImageKind, string>>;

/**
 * Imágenes de la apariencia: el archivo elegido espera en memoria (con una URL temporal para la vista previa)
 * y solo se sube al guardar, igual que la copia del RUT.
 */
export const useAppearanceImages = (form: UseFormReturn<StoreSettingsFormValues>) => {
  const { t } = useTranslation();
  const upload = useUploadAppearanceImage();
  const [pending, setPending] = useState<PendingFiles>({});
  const [errors, setErrors] = useState<ImageErrors>({});
  const objectUrls = useRef<Partial<Record<StoreImageKind, string>>>({});

  const revoke = useCallback((kind: StoreImageKind) => {
    const url = objectUrls.current[kind];
    if (url) URL.revokeObjectURL(url);
    delete objectUrls.current[kind];
  }, []);

  const clearPending = useCallback(() => {
    (Object.keys(objectUrls.current) as StoreImageKind[]).forEach(revoke);
    setPending({});
    setErrors({});
  }, [revoke]);

  // Las URL temporales no sobreviven al cierre de la pantalla.
  useEffect(() => clearPending, [clearPending]);

  const attach = (kind: StoreImageKind, file: File) => {
    if (!IMAGE_ACCEPTED_TYPES.includes(file.type)) {
      setErrors((current) => ({ ...current, [kind]: t('storeSettings.appearanceImages.errType') }));
      return;
    }
    if (file.size === 0 || file.size > IMAGE_MAX_BYTES) {
      setErrors((current) => ({ ...current, [kind]: t('storeSettings.appearanceImages.errSize') }));
      return;
    }
    setErrors((current) => ({ ...current, [kind]: undefined }));
    revoke(kind);
    const url = URL.createObjectURL(file);
    objectUrls.current[kind] = url;
    setPending((current) => ({ ...current, [kind]: file }));
    const previous = form.getValues(`appearance.${kind}`);
    form.setValue(
      `appearance.${kind}`,
      { url, alt: previous?.alt ?? '', ...PENDING_SIZE, focalX: previous?.focalX ?? FOCAL_CENTER, focalY: previous?.focalY ?? FOCAL_CENTER },
      { shouldDirty: true },
    );
    validateAppearanceFields(form);
  };

  const remove = (kind: StoreImageKind) => {
    revoke(kind);
    setPending((current) => ({ ...current, [kind]: undefined }));
    setErrors((current) => ({ ...current, [kind]: undefined }));
    form.setValue(`appearance.${kind}`, null, { shouldDirty: true });
    validateAppearanceFields(form);
  };

  /** Sube las imágenes elegidas y devuelve los valores con las URL definitivas del servidor. */
  const uploadAll = async (values: StoreSettingsFormValues): Promise<StoreSettingsFormValues> => {
    let appearance = values.appearance;
    for (const kind of Object.keys(pending) as StoreImageKind[]) {
      const file = pending[kind];
      const image = appearance[kind];
      if (!file || !image) continue;
      const uploaded = await upload.mutateAsync({ file, kind });
      appearance = { ...appearance, [kind]: { ...image, url: uploaded.url, width: uploaded.width, height: uploaded.height } };
    }
    return { ...values, appearance };
  };

  return {
    pending,
    errors,
    attach,
    remove,
    uploadAll,
    reset: clearPending,
    isUploading: upload.isPending,
    uploadError: upload.error,
  };
};

export type AppearanceImagesState = ReturnType<typeof useAppearanceImages>;
