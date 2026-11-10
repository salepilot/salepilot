import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { storeSettingsKeys } from './queryKeys';
import { EMPTY_RESPONSE_ERROR, RUT_FORM_FIELD } from './storeSettings.constants';

export type StoreSettings = components['schemas']['StoreSettings'];
export type StoreSettingsUpdate = components['schemas']['StoreSettingsUpdate'];
export type StoreAppearanceUpdate = components['schemas']['StoreAppearanceUpdate'];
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

/** Guarda solo el borrador de la apariencia (PATCH parcial): no depende de los datos legales ni del RUT. */
export const useSaveAppearance = () =>
  useSettingsMutation<StoreAppearanceUpdate>(async (body) => (await apiClient.PATCH('/store-settings/appearance', { body })).data);

export const usePublishStore =() =>
  useSettingsMutation<void>(async () => (await apiClient.POST('/store-settings/publish', {})).data);

export const useUnpublishStore = () =>
  useSettingsMutation<void>(async () => (await apiClient.POST('/store-settings/unpublish', {})).data);

export const usePublishAppearance = () => {
  const queryClient = useQueryClient();
  const mutation = useSettingsMutation<void>(async () => (await apiClient.POST('/store-settings/appearance/publish', {})).data);
  // Publicar crea una versión nueva en el servidor: la lista guardada deja de ser vigente.
  return {
    ...mutation,
    mutateAsync: async (): Promise<StoreSettings> => {
      const data = await mutation.mutateAsync();
      await queryClient.invalidateQueries({ queryKey: storeSettingsKeys.versions });
      return data;
    },
  };
};

export type StoreAppearanceVersion = components['schemas']['StoreAppearanceVersion'];

/** Versiones publicadas de la apariencia (más reciente primero). Solo se pide al abrir la lista. */
export const useAppearanceVersions = (enabled: boolean) =>
  useQuery({
    queryKey: storeSettingsKeys.versions,
    enabled,
    queryFn: async (): Promise<StoreAppearanceVersion[]> => {
      const { data } = await apiClient.GET('/store-settings/appearance/versions');
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data.items;
    },
  });

interface RestoreAppearanceInput {
  versionId: string;
  version: number;
}

/** Restaura una versión publicada como borrador; la tienda pública no cambia hasta publicar. */
export const useRestoreAppearanceVersion = () =>
  useSettingsMutation<RestoreAppearanceInput>(
    async ({ versionId, version }) =>
      (await apiClient.POST('/store-settings/appearance/versions/{versionId}/restore', { params: { path: { versionId } }, body: { version } })).data,
  );

export type StorePolicyVersion = components['schemas']['StorePolicyVersion'];
export type StorePolicyKey = components['schemas']['StorePolicyKey'];
export type StorePolicyLinksUpdate = components['schemas']['StorePolicyLinksUpdate'];

interface SavePolicyInput {
  key: StorePolicyKey;
  content: string;
  policiesVersion: number;
}

/**
 * Guarda un solo documento de políticas y publica una versión nueva. No toca los datos legales ni la
 * versión general de la tienda, así que el borrador del resto del formulario se conserva.
 */
export const useSavePolicy = () => {
  const queryClient = useQueryClient();
  const mutation = useSettingsMutation<SavePolicyInput>(
    async ({ key, content, policiesVersion }) =>
      (
        await apiClient.PATCH('/store-settings/policies/{key}', {
          params: { path: { key } },
          body: { policiesVersion, content },
        })
      ).data,
  );
  return {
    ...mutation,
    mutateAsync: async (input: SavePolicyInput): Promise<StoreSettings> => {
      const data = await mutation.mutateAsync(input);
      await queryClient.invalidateQueries({ queryKey: storeSettingsKeys.policyVersions });
      return data;
    },
  };
};

/** Guarda los enlaces externos de las políticas sin crear una versión nueva de los documentos. */
export const useSavePolicyLinks = () =>
  useSettingsMutation<StorePolicyLinksUpdate>(
    async (body) => (await apiClient.PATCH('/store-settings/policy-links', { body })).data,
  );

/** Historial de políticas publicadas; se pide al abrir la sección, no en cada carga del panel. */
export const usePolicyVersions = (enabled: boolean) =>
  useQuery({
    queryKey: storeSettingsKeys.policyVersions,
    enabled,
    queryFn: async (): Promise<StorePolicyVersion[]> => {
      const { data } = await apiClient.GET('/store-settings/policies/versions');
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data.items;
    },
  });

interface RestorePolicyVersionInput {
  versionId: string;
  version: number;
}

/** Restaura una versión publicada como una versión nueva; no borra el historial. */
export const useRestorePolicyVersion = () => {
  const queryClient = useQueryClient();
  const mutation = useSettingsMutation<RestorePolicyVersionInput>(
    async ({ versionId, version }) =>
      (
        await apiClient.POST('/store-settings/policies/versions/{versionId}/restore', {
          params: { path: { versionId } },
          body: { version },
        })
      ).data,
  );
  return {
    ...mutation,
    mutateAsync: async (input: RestorePolicyVersionInput): Promise<StoreSettings> => {
      const data = await mutation.mutateAsync(input);
      await queryClient.invalidateQueries({ queryKey: storeSettingsKeys.policyVersions });
      return data;
    },
  };
};

export type StoreRutFile = components['schemas']['StoreRutFile'];

/** Sube la copia del RUT; el vínculo con la tienda se guarda con el resto del formulario. */
export const useUploadStoreRut = () =>
  useMutation<StoreRutFile, Error, File>({
    mutationFn: async (file) => {
      const form = new FormData();
      form.append(RUT_FORM_FIELD, file);
      const { data } = await apiClient.POST('/store-settings/rut', { body: { file: '' }, bodySerializer: () => form });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
  });
