import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { botKeys } from './queryKeys';
import { EMPTY_CONFIG_ERROR } from './bot.constants';

export type BotGuidance = components['schemas']['StoreAppearanceGuidance'];
export type BotSuggestion = components['schemas']['BotSuggestion'];

/** Si la persona ya vio el recorrido de ayuda. Preferencia de la persona: la fuente de verdad es el servidor. */
export const useBotGuidance = () =>
  useQuery({
    queryKey: botKeys.guidance(),
    queryFn: async (): Promise<BotGuidance> => {
      const { data } = await apiClient.GET('/bot-config/guidance');
      if (!data) throw new Error(EMPTY_CONFIG_ERROR);
      return data;
    },
  });

export const useUpdateBotGuidance = () => {
  const queryClient = useQueryClient();
  return useMutation<BotGuidance, Error, BotGuidance>({
    mutationFn: async (body) => {
      const { data } = await apiClient.PUT('/bot-config/guidance', { body });
      if (!data) throw new Error(EMPTY_CONFIG_ERROR);
      return data;
    },
    onSuccess: (data) => queryClient.setQueryData(botKeys.guidance(), data),
  });
};

/** Pide propuestas de tono y mensajes. No guarda nada: aplicar y guardar son decisiones de la persona. */
export const useBotSuggestions = () =>
  useMutation<BotSuggestion[], Error, string>({
    mutationFn: async (prompt) => {
      const { data } = await apiClient.POST('/bot-config/suggestions', { body: { prompt } });
      if (!data) throw new Error(EMPTY_CONFIG_ERROR);
      return data.items;
    },
  });
