import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { storeSettingsKeys } from './queryKeys';
import { EMPTY_RESPONSE_ERROR } from './storeSettings.constants';

export type StoreExtension = components['schemas']['StoreExtensionAdmin'];
export type StoreExtensionSlot = components['schemas']['StoreExtensionSlot'];

/** Extensiones que SalePilot instaló en la tienda y si el propietario las tiene activas. */
export const useStoreExtensions = () =>
  useQuery({
    queryKey: storeSettingsKeys.extensions,
    queryFn: async (): Promise<StoreExtension[]> => {
      const { data } = await apiClient.GET('/store-settings/extensions');
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data.items;
    },
  });

interface UpdateExtensionInput {
  id: string;
  enabled: boolean;
}

export const useUpdateStoreExtension = () => {
  const queryClient = useQueryClient();
  return useMutation<StoreExtension, Error, UpdateExtensionInput>({
    mutationFn: async ({ id, enabled }) => {
      const { data } = await apiClient.PUT('/store-settings/extensions/{extensionId}', {
        params: { path: { extensionId: id } },
        body: { enabled },
      });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<StoreExtension[]>(storeSettingsKeys.extensions, (current) =>
        current?.map((item) => (item.id === updated.id ? updated : item)),
      );
      // La tienda pública pide sus extensiones por su cuenta; aquí solo se refresca lo del panel.
    },
  });
};
