import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { readImageSize } from '@/shared/media/imageSize';
import { IMAGE_ACCEPTED_TYPES, IMAGE_MAX_BYTES, type StoreImageKind } from '@/shared/storefront-theme';
import { useUploadAppearanceImage } from '../api/useAppearanceImage';
import { validateAppearanceFields, type AppearanceFormValues, type SettingsForm } from './useAppearanceValue';

/** El encuadre ya viene recortado por el editor de imagen: el punto focal queda al centro. */
const FOCAL_CENTER = 0.5;
/** Mientras la imagen no se sube, el servidor aún no ha leído sus dimensiones reales. */
const PENDING_SIZE = { width: 1600, height: 900 } as const;

type PendingFiles = Partial<Record<StoreImageKind, File>>;
type ImageErrors = Partial<Record<StoreImageKind, string>>;

/**
 * Imágenes de la apariencia: el archivo elegido espera en memoria (con una URL temporal para la vista previa)
 * y solo se sube al guardar, igual que la copia del RUT. Las URL temporales se conservan hasta salir de la
 * pantalla para que deshacer pueda volver a una imagen recién elegida sin que el navegador la haya liberado.
 */
export const useAppearanceImages = (form: SettingsForm) => {
  const { t } = useTranslation();
  const upload = useUploadAppearanceImage();
  const [pending, setPending] = useState<PendingFiles>({});
  const [errors, setErrors] = useState<ImageErrors>({});
  const objectUrls = useRef<Set<string>>(new Set());
  // Se conservan por URL para la vista previa, incluso si la persona quita la imagen y deshace.
  // Es un Map estable: la vista previa se recalcula cuando cambia la apariencia, no el Map.
  const [localFiles] = useState<Map<string, File>>(() => new Map());

  const clearPending = useCallback(() => {
    setPending({});
    setErrors({});
  }, []);

  // Las URL temporales viven mientras la pantalla está montada; se liberan al salir.
  useEffect(
    () => () => {
      objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrls.current.clear();
      localFiles.clear();
    },
    [localFiles],
  );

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
    const url = URL.createObjectURL(file);
    objectUrls.current.add(url);
    localFiles.set(url, file);
    setPending((current) => ({ ...current, [kind]: file }));
    const previous = form.getValues(`appearance.${kind}`);
    form.setValue(
      `appearance.${kind}`,
      { url, alt: previous?.alt ?? '', ...PENDING_SIZE, focalX: FOCAL_CENTER, focalY: FOCAL_CENTER },
      { shouldDirty: true },
    );
    // Las medidas reales llegan del navegador antes de subir; el marcador solo cubre el primer instante.
    void readImageSize(file).then((size) => {
      if (!size) return;
      const current = form.getValues(`appearance.${kind}`);
      if (current?.url === url) form.setValue(`appearance.${kind}`, { ...current, ...size }, { shouldDirty: true });
    });
    void validateAppearanceFields(form);
  };

  const remove = (kind: StoreImageKind) => {
    setPending((current) => ({ ...current, [kind]: undefined }));
    setErrors((current) => ({ ...current, [kind]: undefined }));
    form.setValue(`appearance.${kind}`, null, { shouldDirty: true });
    void validateAppearanceFields(form);
  };

  /** Sube las imágenes elegidas y devuelve los valores con las URL definitivas del servidor. */
  const uploadAll = async (values: AppearanceFormValues): Promise<AppearanceFormValues> => {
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
    localFiles,
    reset: clearPending,
    isUploading: upload.isPending,
    uploadError: upload.error,
  };
};

export type AppearanceImagesState = ReturnType<typeof useAppearanceImages>;
