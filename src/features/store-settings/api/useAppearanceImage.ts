import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import type { StoreImageKind } from '@/shared/storefront-theme';
import { storeSettingsKeys } from './queryKeys';
import { APPEARANCE_IMAGE_KIND_FIELD, EMPTY_RESPONSE_ERROR, RUT_FORM_FIELD } from './storeSettings.constants';

export type StoreAppearanceUpload = components['schemas']['StoreAppearanceUpload'];
export type StoreMediaAsset = components['schemas']['StoreMediaAsset'];

/** Además del logo, la portada y la historia, se pueden subir logos de marcas y aliados (`partner`). */
export type StoreUploadKind = StoreImageKind | 'partner' | 'banner';

interface UploadInput {
  file: File;
  kind: StoreUploadKind;
}

/** Imágenes ya subidas a la tienda, para elegirlas sin volver a subirlas. */
export const useAppearanceMediaLibrary = (isOpen: boolean) =>
  useQuery({
    queryKey: storeSettingsKeys.media,
    queryFn: async (): Promise<StoreMediaAsset[]> => {
      const { data } = await apiClient.GET('/store-settings/appearance/images');
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data.items;
    },
    enabled: isOpen,
  });

/** Sube una imagen de la apariencia; la URL devuelta se guarda con el resto del formulario. */
export const useUploadAppearanceImage = () => {
  const queryClient = useQueryClient();
  return useMutation<StoreAppearanceUpload, Error, UploadInput>({
    mutationFn: async ({ file, kind }) => {
      const form = new FormData();
      form.append(RUT_FORM_FIELD, file);
      form.append(APPEARANCE_IMAGE_KIND_FIELD, kind);
      const { data } = await apiClient.POST('/store-settings/appearance/images', {
        body: { file: '', kind },
        bodySerializer: () => form,
      });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSuccess: () => {
      // La imagen recién subida entra en la biblioteca al volver a abrirla.
      void queryClient.invalidateQueries({ queryKey: storeSettingsKeys.media });
    },
  });
};
