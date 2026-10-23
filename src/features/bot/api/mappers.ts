import type { BotConfigSchema } from '@/shared/api';

export interface BotConfigViewModel {
  id?: string | undefined;
  welcomeMessage: string;
  defaultFallbackMessage?: string | undefined;
  autoHandoffEnabled?: boolean | undefined;
  maxUnansweredMessages?: number | undefined;
  businessHours?: {
    enabled: boolean;
    timezone?: string | undefined;
    schedule: { dayOfWeek: number; startTime: string; endTime: string }[];
  } | undefined;
  promptInstructions?: string | undefined;
  updatedAt: Date;
}

export const mapBotConfigDtoToViewModel = (dto: BotConfigSchema): BotConfigViewModel => {
  const d = dto as any;
  return {
    ...(dto.id ? { id: dto.id } : {}),
    welcomeMessage: dto.welcomeMessage,
    ...(dto.defaultFallbackMessage ? { defaultFallbackMessage: dto.defaultFallbackMessage } : {}),
    ...(dto.autoHandoffEnabled !== undefined ? { autoHandoffEnabled: dto.autoHandoffEnabled } : {}),
    ...(dto.maxUnansweredMessages !== undefined ? { maxUnansweredMessages: dto.maxUnansweredMessages } : {}),
    ...(dto.businessHours ? { businessHours: dto.businessHours } : {}),
    ...(dto.promptInstructions ? { promptInstructions: dto.promptInstructions } : {}),
    updatedAt: d.updatedAt ? new Date(d.updatedAt) : new Date(),
  };
};
