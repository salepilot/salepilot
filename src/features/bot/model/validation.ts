import { z } from 'zod';
import type { TranslationKey } from '@/shared/i18n/types';
import { BOT_TONES } from '../api/bot.constants';

type Translate = (key: TranslationKey) => string;

export const BOT_LIMITS = {
  nameMin: 2,
  nameMax: 50,
  welcomeMin: 5,
  welcomeMax: 300,
  policyMax: 500,
  messageMax: 300,
  retriesMin: 1,
  retriesMax: 10,
  discountMin: 0,
  discountMax: 100,
} as const;

const SHORTCUT_PREFIX = '/';
const TEMPLATE_STATUSES = ['approved', 'pending', 'rejected'] as const;

/** Esquema del formulario del bot; los mensajes se traducen con la función `t` de la pantalla. */
export const createBotConfigSchema = (t: Translate) =>
  z.object({
    botName: z.string().min(BOT_LIMITS.nameMin, t('botForm.validation.nameMin')).max(BOT_LIMITS.nameMax, t('botForm.validation.nameMax')),
    tone: z.enum(BOT_TONES, { message: t('botForm.validation.toneRequired') }),
    language: z.string().min(2, t('botForm.validation.languageRequired')),
    welcomeMessage: z.string().min(BOT_LIMITS.welcomeMin, t('botForm.validation.welcomeMin')).max(BOT_LIMITS.welcomeMax, t('botForm.validation.welcomeMax')),

    shippingPolicy: z.string().max(BOT_LIMITS.policyMax, t('botForm.validation.shippingMax')),
    returnPolicy: z.string().max(BOT_LIMITS.policyMax, t('botForm.validation.returnMax')),
    businessHours: z.object({
      enabled: z.boolean(),
      timezone: z.string().min(1, t('botForm.validation.timezoneRequired')),
      schedule: z.array(z.object({ dayOfWeek: z.number().int().min(0).max(6), startTime: z.string(), endTime: z.string() })),
    }),
    outsideHoursMessage: z.string().max(BOT_LIMITS.messageMax, t('botForm.validation.outsideMax')),

    autoHandoffEnabled: z.boolean(),
    maxUnansweredMessages: z.number().min(BOT_LIMITS.retriesMin, t('botForm.validation.retriesMin')).max(BOT_LIMITS.retriesMax, t('botForm.validation.retriesMax')),
    handoffTriggers: z.array(z.string()).min(1, t('botForm.validation.triggersMin')),
    handoffMessage: z.string().min(BOT_LIMITS.welcomeMin, t('botForm.validation.handoffMin')).max(BOT_LIMITS.messageMax, t('botForm.validation.handoffMax')),

    quickReplies: z.array(
      z.object({
        id: z.string(),
        shortcut: z.string().startsWith(SHORTCUT_PREFIX, t('botForm.validation.shortcutSlash')),
        text: z.string().min(2, t('botForm.validation.replyRequired')),
      }),
    ),

    whatsappTemplates: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        content: z.string(),
        category: z.string(),
        status: z.enum(TEMPLATE_STATUSES),
      }),
    ),

    forbiddenTopics: z.array(z.string()),
    maxDiscountPercentage: z.number().min(BOT_LIMITS.discountMin, t('botForm.validation.discountMin')).max(BOT_LIMITS.discountMax, t('botForm.validation.discountMax')),
  });

export type BotConfigFormValues = z.infer<ReturnType<typeof createBotConfigSchema>>;
