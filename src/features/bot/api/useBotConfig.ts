import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiClient } from '@/shared/api';
import { botKeys } from './queryKeys';
import { mapBotConfigDtoToViewModel, type BotConfigViewModel, type ServerBotConfig } from './mappers';
import {
  CONFLICT_ERROR_NAME,
  DEFAULT_LANGUAGE,
  DEFAULT_MAX_UNANSWERED,
  DEFAULT_TIMEZONE,
  DEFAULT_TONE,
  EMPTY_CONFIG_ERROR,
  HTTP_CONFLICT,
  IF_MATCH_PREFIX,
  INITIAL_VERSION,
} from './bot.constants';

export class BotConfigConflictError extends Error {
  serverConfig: BotConfigViewModel;
  constructor(message: string, serverConfig: BotConfigViewModel) {
    super(message);
    this.name = CONFLICT_ERROR_NAME;
    this.serverConfig = serverConfig;
  }
}

export const useBotConfig = () => {
  return useQuery<BotConfigViewModel, Error>({
    queryKey: botKeys.config(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/bot-config');
      if (!data) throw new Error(EMPTY_CONFIG_ERROR);
      return mapBotConfigDtoToViewModel(data);
    },
    staleTime: 5 * 60_000,
  });
};

/** Cuerpo del PUT: el contrato completo. La versión viaja en `If-Match`; el servidor decide la nueva. */
const buildBody = (input: Partial<BotConfigViewModel>): ServerBotConfig => ({
  id: input.id ?? '',
  version: input.version ?? INITIAL_VERSION,
  botName: input.botName ?? '',
  tone: input.tone ?? DEFAULT_TONE,
  language: input.language ?? DEFAULT_LANGUAGE,
  welcomeMessage: input.welcomeMessage ?? '',
  defaultFallbackMessage: input.defaultFallbackMessage ?? '',
  autoHandoffEnabled: input.autoHandoffEnabled ?? false,
  maxUnansweredMessages: input.maxUnansweredMessages ?? DEFAULT_MAX_UNANSWERED,
  // Las instrucciones del prompt se conservan tal como las tiene el servidor.
  promptInstructions: input.promptInstructions ?? '',
  businessHours: input.businessHours ?? { enabled: false, timezone: DEFAULT_TIMEZONE, schedule: [], exceptions: [] },
  shippingPolicy: input.shippingPolicy ?? '',
  returnPolicy: input.returnPolicy ?? '',
  outsideHoursMessage: input.outsideHoursMessage ?? '',
  handoffTriggers: input.handoffTriggers ?? [],
  handoffMessage: input.handoffMessage ?? '',
  handoffHours: input.handoffHours ?? {
    enabled: false,
    timezone: DEFAULT_TIMEZONE,
    schedule: [],
    exceptions: [],
    channels: [],
  },
  outsideHandoffMessage: input.outsideHandoffMessage ?? '',
  callbackEnabled: input.callbackEnabled ?? false,
  quickReplies: input.quickReplies ?? [],
  whatsappTemplates: input.whatsappTemplates ?? [],
  forbiddenTopics: input.forbiddenTopics ?? [],
  maxDiscountPercentage: input.maxDiscountPercentage ?? 0,
  updatedAt: (input.updatedAt ?? new Date()).toISOString(),
});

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
      try {
        const { data } = await apiClient.PUT('/bot-config', {
          ...(currentVersion ? { headers: { 'If-Match': `${IF_MATCH_PREFIX}${currentVersion}` } } : {}),
          body: buildBody(input),
        });
        if (!data) throw new Error(EMPTY_CONFIG_ERROR);
        return mapBotConfigDtoToViewModel(data);
      } catch (error: unknown) {
        // Otra persona guardó antes: se trae la versión vigente para mostrar las diferencias.
        if (error instanceof ApiError && error.status === HTTP_CONFLICT) {
          const { data: latest } = await apiClient.GET('/bot-config');
          throw new BotConfigConflictError(error.message, mapBotConfigDtoToViewModel(latest));
        }
        throw error;
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: botKeys.config() });
    },
  });
};
