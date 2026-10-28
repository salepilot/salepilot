import type { BotConfigSchema } from '@/shared/api';
import {
  BOT_TONES,
  DEFAULT_LANGUAGE,
  DEFAULT_MAX_UNANSWERED,
  DEFAULT_TIMEZONE,
  DEFAULT_TONE,
  INITIAL_VERSION,
} from './bot.constants';

export interface QuickReplyItem {
  id: string;
  shortcut: string;
  text: string;
}

export interface WhatsAppTemplateItem {
  id: string;
  name: string;
  content: string;
  category: string;
  status: 'approved' | 'pending' | 'rejected';
}

export interface BotConfigViewModel {
  id: string;
  version: number;
  etag?: string | undefined;

  // 1. Identidad
  botName: string;
  tone: 'formal' | 'cercano' | 'neutro';
  language: string;
  welcomeMessage: string;

  // 2. Reglas del negocio
  shippingPolicy: string;
  returnPolicy: string;
  outsideHoursMessage: string;
  businessHours: {
    enabled: boolean;
    timezone: string;
    schedule: { dayOfWeek: number; startTime: string; endTime: string }[];
  };

  // 3. Traspaso a humano
  autoHandoffEnabled: boolean;
  maxUnansweredMessages: number;
  handoffTriggers: string[];
  handoffMessage: string;

  // 4. Respuestas rápidas y plantillas
  quickReplies: QuickReplyItem[];
  whatsappTemplates: WhatsAppTemplateItem[];

  // 5. Límites y seguridad
  forbiddenTopics: string[];
  maxDiscountPercentage: number;

  /** Instrucciones del prompt que guarda el servidor; esta pantalla no las edita, solo las conserva. */
  promptInstructions?: string | undefined;

  updatedAt: Date;
}

type ServerBusinessHours = BotConfigSchema['businessHours'] & { timezone?: string };

/**
 * Campos que el backend puede enviar además de los del contrato (identidad, políticas, plantillas…).
 * Si no llegan, el bot queda SIN ellos: nunca se inventan políticas, descuentos ni plantillas.
 */
interface BotConfigExtras {
  version?: number;
  etag?: string;
  botName?: string;
  tone?: string;
  language?: string;
  shippingPolicy?: string;
  returnPolicy?: string;
  outsideHoursMessage?: string;
  handoffTriggers?: string[];
  handoffMessage?: string;
  quickReplies?: QuickReplyItem[];
  whatsappTemplates?: WhatsAppTemplateItem[];
  forbiddenTopics?: string[];
  maxDiscountPercentage?: number;
  updatedAt?: string;
}

export type ServerBotConfig = Omit<BotConfigSchema, 'businessHours'> & {
  businessHours: ServerBusinessHours;
} & BotConfigExtras;

const isTone = (value: string | undefined): value is BotConfigViewModel['tone'] => BOT_TONES.some((tone) => tone === value);

export const mapBotConfigDtoToViewModel = (dto: Partial<ServerBotConfig> | null | undefined): BotConfigViewModel => {
  const d = dto ?? {};
  return {
    id: d.id ?? '',
    version: d.version ?? INITIAL_VERSION,
    etag: d.etag,

    botName: d.botName ?? '',
    tone: isTone(d.tone) ? d.tone : DEFAULT_TONE,
    language: d.language ?? DEFAULT_LANGUAGE,
    welcomeMessage: d.welcomeMessage ?? '',

    shippingPolicy: d.shippingPolicy ?? '',
    returnPolicy: d.returnPolicy ?? '',
    outsideHoursMessage: d.outsideHoursMessage ?? '',
    businessHours: {
      enabled: d.businessHours?.enabled ?? false,
      timezone: d.businessHours?.timezone ?? DEFAULT_TIMEZONE,
      schedule: d.businessHours?.schedule ?? [],
    },

    autoHandoffEnabled: d.autoHandoffEnabled ?? false,
    maxUnansweredMessages: d.maxUnansweredMessages ?? DEFAULT_MAX_UNANSWERED,
    handoffTriggers: d.handoffTriggers ?? [],
    handoffMessage: d.handoffMessage ?? d.defaultFallbackMessage ?? '',

    quickReplies: d.quickReplies ?? [],
    whatsappTemplates: d.whatsappTemplates ?? [],

    forbiddenTopics: d.forbiddenTopics ?? [],
    // Sin dato del servidor el bot NO está autorizado a dar descuentos.
    maxDiscountPercentage: d.maxDiscountPercentage ?? 0,

    promptInstructions: d.promptInstructions,

    updatedAt: d.updatedAt ? new Date(d.updatedAt) : new Date(),
  };
};
