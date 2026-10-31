import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { botKeys } from './queryKeys';
import { EMPTY_STATUS_ERROR } from './bot.constants';

export type BotRunState = components['schemas']['BotRunState'];
export type BotStatus = components['schemas']['BotStatus'];

/** Si el bot atiende o está en pausa. El servidor decide el efecto; el front solo lo refleja. */
export const useBotStatus = () =>
  useQuery({
    queryKey: botKeys.status(),
    queryFn: async (): Promise<BotStatus> => {
      const { data } = await apiClient.GET('/bot/status');
      if (!data) throw new Error(EMPTY_STATUS_ERROR);
      return data;
    },
  });

/** Pausa o reanuda el bot; la pantalla cambia con la respuesta del servidor, no antes. */
export const useUpdateBotStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (status: BotRunState): Promise<BotStatus> => {
      const { data } = await apiClient.PUT('/bot/status', { body: { status } });
      if (!data) throw new Error(EMPTY_STATUS_ERROR);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(botKeys.status(), data);
    },
  });
};
