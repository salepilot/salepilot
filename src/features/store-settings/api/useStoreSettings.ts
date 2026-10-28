import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { storeSettingsKeys } from './queryKeys';
import { EMPTY_RESPONSE_ERROR } from './storeSettings.constants';

export type StoreSettings = components['schemas']['StoreSettings'];
export type StoreSettingsUpdate = components['schemas']['StoreSettingsUpdate'];
export type ReadinessKey = components['schemas']['StoreReadiness']['items'][number]['key'];

export const useStoreSettings = () =>
  useQuery({
    queryKey: storeSettingsKeys.all,
    queryFn: async (): Promise<StoreSettings> => {
      const { data } = await apiClient.GET('/store-settings');
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
  });

const useSettingsMutation = <TInput>(run: (input: TInput) => Promise<StoreSettings | undefined>) => {
  const queryClient = useQueryClient();
  return useMutation<StoreSettings, Error, TInput>({
    mutationFn: async (input) => {
      const data = await run(input);
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSuccess: (data) => {
      // La respuesta ya trae el estado vigente (incluida la versión nueva): no hace falta volver a pedirlo.
      queryClient.setQueryData(storeSettingsKeys.all, data);
    },
  });
};

export const useSaveStoreSettings = () =>
  useSettingsMutation<StoreSettingsUpdate>(async (body) => (await apiClient.PUT('/store-settings', { body })).data);

export const usePublishStore = () =>
  useSettingsMutation<void>(async () => (await apiClient.POST('/store-settings/publish', {})).data);

export const useUnpublishStore = () =>
  useSettingsMutation<void>(async () => (await apiClient.POST('/store-settings/unpublish', {})).data);
