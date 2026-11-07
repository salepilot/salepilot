import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { t } from '@/shared/i18n';
import { ENTITLEMENTS_QUERY_KEY } from '@/shared/entitlements';
import { channelKeys } from './queryKeys';
import { CHANNEL_STATUSES, EMPTY_CONNECT_ERROR, INTEGRATION_STATUSES, LIST_PAGE_SIZE } from '../channels.constants';
import type { components } from '@/shared/api';
import {
  mapChannelDtoToViewModel,
  mapIntegrationDtoToViewModel,
  type ChannelViewModel,
  type IntegrationViewModel,
} from './mappers';

export const useChannelsList = () => {
  return useQuery<ChannelViewModel[], Error>({
    queryKey: channelKeys.channels(),
    queryFn: async () => {
      const response = await apiClient.GET('/channels', { params: { query: { limit: LIST_PAGE_SIZE } } });
      if (response.error || !response.data) {
        throw new Error(t('settings.loadError'));
      }
      return response.data.items.map(mapChannelDtoToViewModel);
    },
    staleTime: 5 * 60_000,
  });
};

export const useIntegrationsList = () => {
  return useQuery<IntegrationViewModel[], Error>({
    queryKey: channelKeys.integrations(),
    queryFn: async () => {
      const response = await apiClient.GET('/integrations', { params: { query: { limit: LIST_PAGE_SIZE } } });
      if (response.error || !response.data) {
        throw new Error(t('settings.loadError'));
      }
      return response.data.items.map(mapIntegrationDtoToViewModel);
    },
    staleTime: 5 * 60_000,
  });
};

export const useToggleChannel = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, newStatus }: { id: string; newStatus: 'active' | 'inactive' }) => {
      const mappedStatus = newStatus === 'active'
        ? CHANNEL_STATUSES.connected
        : CHANNEL_STATUSES.disconnected;
      const response = await apiClient.PATCH('/channels/{id}', {
        params: { path: { id } },
        body: { status: mappedStatus },
      });

      if (response.error || !response.data) {
        throw new Error(t('settings.channelToggleError'));
      }

      return mapChannelDtoToViewModel(response.data);
    },
    onMutate: async ({ id, newStatus }) => {
      const listKey = channelKeys.channels();
      await queryClient.cancelQueries({ queryKey: listKey });

      const previousChannels = queryClient.getQueryData<ChannelViewModel[]>(listKey);

      queryClient.setQueryData<ChannelViewModel[] | undefined>(listKey, (old) => {
        if (!old) return old;
        return old.map((ch) => (ch.id === id ? { ...ch, status: newStatus } : ch));
      });

      return { previousChannels };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousChannels) {
        queryClient.setQueryData(channelKeys.channels(), context.previousChannels);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.channels() });
    },
  });
};

/**
 * Sincronizar es la única operación de integración que expone el contrato (`PATCH status=connected`):
 * el servidor decide cuándo empieza y termina la sincronización. Reconectar usa la misma llamada,
 * por eso la interfaz lo rotula como «Reconectar» cuando la integración está desconectada.
 */
export const useSyncIntegration = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.PATCH('/integrations/{id}', {
        params: { path: { id } },
        body: { status: INTEGRATION_STATUSES.connected },
      });

      if (response.error || !response.data) {
        throw new Error(t('settings.syncError'));
      }

      return mapIntegrationDtoToViewModel(response.data);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.integrations() });
    },
  });
};

export const useDisconnectIntegration = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.PATCH('/integrations/{id}', {
        params: { path: { id } },
        body: { status: INTEGRATION_STATUSES.disconnected },
      });

      if (response.error || !response.data) {
        throw new Error(t('settings.disconnectError'));
      }

      return mapIntegrationDtoToViewModel(response.data);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.integrations() });
      // El contador «N de M integraciones» sale de los derechos del plan.
      void queryClient.invalidateQueries({ queryKey: ENTITLEMENTS_QUERY_KEY });
    },
  });
};

export type ChannelTypeValue = components['schemas']['Channel']['type'];
/** Todos los proveedores que puede devolver el servidor. */
export type IntegrationProviderAny = components['schemas']['Integration']['provider'];
/** Proveedores que se conectan con la autorización del propio proveedor (OAuth) o con un webhook propio. */
export type IntegrationProviderValue = components['schemas']['IntegrationCredentialsCreate']['provider'] extends infer Credential
  ? Exclude<IntegrationProviderAny, Credential>
  : never;

export interface ConnectChannelInput {
  type: ChannelTypeValue;
  name: string;
  /** Canal existente cuya autorización se renueva (no gasta cupo del plan). */
  reconnectChannelId?: string;
}

/** Pide al servidor iniciar la conexión y devuelve la dirección de autorización del proveedor. */
export const useConnectChannel = () => {
  return useMutation<string, Error, ConnectChannelInput>({
    mutationFn: async (body) => {
      const { data } = await apiClient.POST('/channels/connect-sessions', { body });
      if (!data) throw new Error(EMPTY_CONNECT_ERROR);
      return data.authorizationUrl;
    },
  });
};

export const useConnectIntegration = () => {
  return useMutation<string, Error, { provider: IntegrationProviderValue; name: string }>({
    mutationFn: async (body) => {
      const { data } = await apiClient.POST('/integrations/connect-sessions', { body });
      if (!data) throw new Error(EMPTY_CONNECT_ERROR);
      return data.authorizationUrl;
    },
  });
};

export const useDeleteChannel = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.DELETE('/channels/{id}', { params: { path: { id } } });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.channels() });
    },
  });
};

export type CustomWebhookUpdateInput = components['schemas']['CustomWebhookUpdate'];
export type CustomWebhookCreateInput = components['schemas']['CustomWebhookCreate'];

/** El secreto de firma se envía una vez y el servidor lo cifra: la respuesta no lo incluye. */
export const useCreateCustomWebhook = () => {
  const queryClient = useQueryClient();
  return useMutation<IntegrationViewModel, Error, CustomWebhookCreateInput>({
    mutationFn: async (body) => {
      const { data } = await apiClient.POST('/integrations/custom-webhook', { body });
      if (!data) throw new Error(EMPTY_CONNECT_ERROR);
      return mapIntegrationDtoToViewModel(data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: channelKeys.integrations() });
      void queryClient.invalidateQueries({ queryKey: ENTITLEMENTS_QUERY_KEY });
    },
  });
};

export const useUpdateCustomWebhook = () => {
  const queryClient = useQueryClient();
  return useMutation<IntegrationViewModel, Error, { id: string; body: CustomWebhookUpdateInput }>({
    mutationFn: async ({ id, body }) => {
      const { data } = await apiClient.PUT('/integrations/{id}/custom-webhook', { params: { path: { id } }, body });
      if (!data) throw new Error(EMPTY_CONNECT_ERROR);
      return mapIntegrationDtoToViewModel(data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: channelKeys.integrations() });
    },
  });
};

export type CredentialsCreateInput = components['schemas']['IntegrationCredentialsCreate'];
export type CredentialsUpdateInput = components['schemas']['IntegrationCredentialsUpdate'];

/** Las credenciales se envían una vez y el servidor las cifra: la respuesta no las incluye. */
export const useCreateCredentialsIntegration = () => {
  const queryClient = useQueryClient();
  return useMutation<IntegrationViewModel, Error, CredentialsCreateInput>({
    mutationFn: async (body) => {
      const { data } = await apiClient.POST('/integrations/credentials', { body });
      if (!data) throw new Error(EMPTY_CONNECT_ERROR);
      return mapIntegrationDtoToViewModel(data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: channelKeys.integrations() });
      void queryClient.invalidateQueries({ queryKey: ENTITLEMENTS_QUERY_KEY });
    },
  });
};

export const useUpdateCredentialsIntegration = () => {
  const queryClient = useQueryClient();
  return useMutation<IntegrationViewModel, Error, { id: string; body: CredentialsUpdateInput }>({
    mutationFn: async ({ id, body }) => {
      const { data } = await apiClient.PUT('/integrations/{id}/credentials', { params: { path: { id } }, body });
      if (!data) throw new Error(EMPTY_CONNECT_ERROR);
      return mapIntegrationDtoToViewModel(data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: channelKeys.integrations() });
    },
  });
};
