import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { channelKeys } from './queryKeys';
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
      const response = await apiClient.GET('/channels');
      if (response.error || !response.data) {
        throw new Error('Error al cargar la lista de canales');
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
      const response = await apiClient.GET('/integrations');
      if (response.error || !response.data) {
        throw new Error('Error al cargar la lista de integraciones');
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
      const mappedStatus = newStatus === 'active' ? 'connected' : 'disconnected';
      const response = await apiClient.PATCH('/channels/{id}', {
        params: { path: { id } },
        body: { status: mappedStatus },
      });

      if (response.error || !response.data) {
        throw new Error('Error al actualizar el estado del canal');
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

export const useSyncIntegration = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.PATCH('/integrations/{id}', {
        params: { path: { id } },
        body: { status: 'connected' },
      });

      if (response.error || !response.data) {
        throw new Error('Error al sincronizar la integración');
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
        body: { status: 'disconnected' },
      });

      if (response.error || !response.data) {
        throw new Error('Error al desconectar la integración');
      }

      return mapIntegrationDtoToViewModel(response.data);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.integrations() });
    },
  });
};
