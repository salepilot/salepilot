import type { BotConfigSchema } from '@/shared/api';
import type { HandoffChannelHours, ScheduleException, ScheduleInterval } from '../model/schedule.constants';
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
    schedule: ScheduleInterval[];
    exceptions: ScheduleException[];
  };

  // 3. Traspaso a humano
  autoHandoffEnabled: boolean;
  maxUnansweredMessages: number;
  handoffTriggers: string[];
  handoffMessage: string;
  /** Horario en que hay personas disponibles para recibir el traspaso; fuera de él el bot sigue vendiendo. */
  handoffHours: {
    enabled: boolean;
    timezone: string;
    schedule: ScheduleInterval[];
    exceptions: ScheduleException[];
    /** Overrides por canal; si un canal no está activo, aplica el horario general. */
    channels: HandoffChannelHours[];
  };
  outsideHandoffMessage: string;
  /** Ofrece agendar una devolución de llamada cuando el traspaso queda diferido. */
  callbackEnabled: boolean;
  /** Respuesta de reserva cuando el bot no entiende; se conserva pero no se edita en esta pantalla. */
  defaultFallbackMessage: string;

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

/** El contrato ya describe todos los campos que el backend acepta; no hay extras tipados a mano. */
export type ServerBotConfig = BotConfigSchema;

const isTone = (value: string | undefined): value is BotConfigViewModel['tone'] => BOT_TONES.some((tone) => tone === value);

type ServerException = NonNullable<NonNullable<BotConfigSchema['businessHours']>['exceptions']>[number];

/** Normaliza las excepciones del contrato al modelo del formulario (los campos opcionales pasan a `null`). */
const mapExceptions = (items: readonly ServerException[] | undefined): ScheduleException[] =>
  (items ?? []).map((item) => ({
    id: item.id,
    date: item.date,
    closed: item.closed,
    startTime: item.startTime ?? null,
    endTime: item.endTime ?? null,
    label: item.label ?? null,
  }));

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
      exceptions: mapExceptions(d.businessHours?.exceptions),
    },

    autoHandoffEnabled: d.autoHandoffEnabled ?? false,
    maxUnansweredMessages: d.maxUnansweredMessages ?? DEFAULT_MAX_UNANSWERED,
    handoffTriggers: d.handoffTriggers ?? [],
    // Compatibilidad con respuestas antiguas que solo traían `defaultFallbackMessage`.
    handoffMessage: d.handoffMessage ?? d.defaultFallbackMessage ?? '',
    handoffHours: {
      enabled: d.handoffHours?.enabled ?? false,
      timezone: d.handoffHours?.timezone ?? DEFAULT_TIMEZONE,
      schedule: d.handoffHours?.schedule ?? [],
      exceptions: mapExceptions(d.handoffHours?.exceptions),
      channels: (d.handoffHours?.channels ?? []).map((channel) => ({
        channel: channel.channel,
        enabled: channel.enabled,
        timezone: channel.timezone,
        schedule: channel.schedule,
        exceptions: mapExceptions(channel.exceptions),
      })),
    },
    outsideHandoffMessage: d.outsideHandoffMessage ?? '',
    callbackEnabled: d.callbackEnabled ?? false,
    defaultFallbackMessage: d.defaultFallbackMessage ?? '',

    quickReplies: d.quickReplies ?? [],
    whatsappTemplates: d.whatsappTemplates ?? [],

    forbiddenTopics: d.forbiddenTopics ?? [],
    // Sin dato del servidor el bot NO está autorizado a dar descuentos.
    maxDiscountPercentage: d.maxDiscountPercentage ?? 0,

    promptInstructions: d.promptInstructions,

    updatedAt: d.updatedAt ? new Date(d.updatedAt) : new Date(),
  };
};
