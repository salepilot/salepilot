import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { storeSettingsKeys } from './queryKeys';
import { EMPTY_RESPONSE_ERROR } from './storeSettings.constants';

export type AppearanceGuidance = components['schemas']['StoreAppearanceGuidance'];

/** Si la persona ya vio el recorrido de ayuda. Preferencia de la persona: la fuente de verdad es el servidor. */
export const useAppearanceGuidance = () =>
  useQuery({
    queryKey: storeSettingsKeys.guidance,
    queryFn: async (): Promise<AppearanceGuidance> => {
      const { data } = await apiClient.GET('/store-settings/appearance/guidance');
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
  });

export const useUpdateAppearanceGuidance = () => {
  const queryClient = useQueryClient();
  return useMutation<AppearanceGuidance, Error, AppearanceGuidance>({
    mutationFn: async (body) => {
      const { data } = await apiClient.PUT('/store-settings/appearance/guidance', { body });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSuccess: (data) => queryClient.setQueryData(storeSettingsKeys.guidance, data),
  });
};
