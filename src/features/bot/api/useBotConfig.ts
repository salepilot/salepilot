import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { botKeys } from './queryKeys';
import { mapBotConfigDtoToViewModel, type BotConfigViewModel } from './mappers';

export class BotConfigConflictError extends Error {
  serverConfig: BotConfigViewModel;
  constructor(message: string, serverConfig: BotConfigViewModel) {
    super(message);
    this.name = 'BotConfigConflictError';
    this.serverConfig = serverConfig;
  }
}

export const useBotConfig = () => {
  return useQuery<BotConfigViewModel, Error>({
    queryKey: botKeys.config(),
    queryFn: async () => {
      const response = await apiClient.GET('/bot-config');
      if (response.error || !response.data) {
        throw new Error('Error al cargar la configuración del bot');
      }
      return mapBotConfigDtoToViewModel(response.data);
    },
    staleTime: 5 * 60_000,
  });
};

export const useUpdateBotConfig = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      input,
      currentVersion,
    }: {
      input: Partial<BotConfigViewModel>;
      currentVersion?: number;
    }) => {
      const response = await apiClient.PUT('/bot-config', {
        headers: currentVersion ? { 'If-Match': `v${currentVersion}` } : undefined,
        body: {
          id: input.id || 'bot_cfg_01',
          welcomeMessage: input.welcomeMessage || '¡Hola! Bienvenid@.',
          defaultFallbackMessage: input.handoffMessage || 'Un asesor continuará tu atención.',
          autoHandoffEnabled: input.autoHandoffEnabled ?? true,
          maxUnansweredMessages: input.maxUnansweredMessages ?? 3,
          promptInstructions: input.shippingPolicy || '',
          businessHours: input.businessHours || { enabled: true, timezone: 'America/Bogota', schedule: [] },
          botName: input.botName,
          tone: input.tone,
          language: input.language,
          shippingPolicy: input.shippingPolicy,
          returnPolicy: input.returnPolicy,
          outsideHoursMessage: input.outsideHoursMessage,
          handoffTriggers: input.handoffTriggers,
          quickReplies: input.quickReplies,
          whatsappTemplates: input.whatsappTemplates,
          forbiddenTopics: input.forbiddenTopics,
          maxDiscountPercentage: input.maxDiscountPercentage,
          version: (input.version ?? 1) + 1,
        } as any,
      });

      if ((response as any).response?.status === 409 || (response as any).status === 409) {
        // Fetch current server version
        const currentServerRes = await apiClient.GET('/bot-config');
        const serverVm = mapBotConfigDtoToViewModel(currentServerRes.data || {});
        throw new BotConfigConflictError(
          'La configuración fue modificada por otro usuario. Por favor recarga la nueva versión.',
          serverVm
        );
      }

      if (response.error || !response.data) {
        throw new Error('Error al actualizar la configuración del bot');
      }

      return mapBotConfigDtoToViewModel(response.data);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: botKeys.config() });
    },
  });
};
