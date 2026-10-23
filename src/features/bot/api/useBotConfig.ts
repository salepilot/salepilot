import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { botKeys } from './queryKeys';
import { mapBotConfigDtoToViewModel, type BotConfigViewModel } from './mappers';

export const useBotConfig = () => {
  return useQuery<BotConfigViewModel, Error>({
    queryKey: botKeys.config(),
    queryFn: async () => {
      const response = await apiClient.GET('/bot-config');
      if (response.error || !response.data) {
        throw new Error('Error al cargar configuración del bot');
      }
      return mapBotConfigDtoToViewModel(response.data);
    },
    staleTime: 5 * 60_000,
  });
};

export const useUpdateBotConfig = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: Partial<BotConfigViewModel>) => {
      const response = await apiClient.PUT('/bot-config', {
        body: {
          welcomeMessage: input.welcomeMessage || '¡Hola! Bienvenido.',
          ...(input.defaultFallbackMessage ? { defaultFallbackMessage: input.defaultFallbackMessage } : {}),
          ...(input.autoHandoffEnabled !== undefined ? { autoHandoffEnabled: input.autoHandoffEnabled } : {}),
          ...(input.maxUnansweredMessages !== undefined ? { maxUnansweredMessages: input.maxUnansweredMessages } : {}),
          ...(input.promptInstructions ? { promptInstructions: input.promptInstructions } : {}),
        },
      });

      if (response.error || !response.data) {
        throw new Error('Error al actualizar configuración del bot');
      }

      return mapBotConfigDtoToViewModel(response.data);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: botKeys.config() });
    },
  });
};
