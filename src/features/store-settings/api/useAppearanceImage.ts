import { useMutation } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import type { StoreImageKind } from '@/shared/storefront-theme';
import { APPEARANCE_IMAGE_KIND_FIELD, EMPTY_RESPONSE_ERROR, RUT_FORM_FIELD } from './storeSettings.constants';

export type StoreAppearanceUpload = components['schemas']['StoreAppearanceUpload'];

interface UploadInput {
  file: File;
  kind: StoreImageKind;
}

/** Sube una imagen de la apariencia; la URL devuelta se guarda con el resto del formulario. */
export const useUploadAppearanceImage = () =>
  useMutation<StoreAppearanceUpload, Error, UploadInput>({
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
  });
