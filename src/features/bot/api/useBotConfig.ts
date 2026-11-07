import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { botKeys } from './queryKeys';
import { mapBotConfigDtoToViewModel, type BotConfigViewModel, type ServerBotConfig } from './mappers';
import {
  DEFAULT_LANGUAGE,
  DEFAULT_MAX_UNANSWERED,
  DEFAULT_TIMEZONE,
  DEFAULT_TONE,
  EMPTY_CONFIG_ERROR,
  INITIAL_VERSION,
} from './bot.constants';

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

/** Cuerpo del contrato completo (borrador). El servidor decide la versión nueva. */
export const buildBotConfigBody = (input: Partial<BotConfigViewModel>): ServerBotConfig => ({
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

