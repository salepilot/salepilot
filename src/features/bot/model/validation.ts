/* eslint-disable i18next/no-literal-string -- las rutas de campo de Zod son identificadores internos, no texto visible. */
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
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Esquema del formulario del bot; los mensajes se traducen con la función `t` de la pantalla. */
export const createBotConfigSchema = (t: Translate) => {
  const intervalSchema = z.object({
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: z.string().regex(TIME_PATTERN, t('botForm.validation.timeRequired')),
    endTime: z.string().regex(TIME_PATTERN, t('botForm.validation.timeRequired')),
  });

  const exceptionSchema = z.object({
    id: z.string(),
    date: z.string().regex(DATE_PATTERN, t('botForm.validation.exceptionDate')),
    closed: z.boolean(),
    startTime: z.string().nullable(),
    endTime: z.string().nullable(),
    label: z.string().nullable(),
  });

  const weeklySchema = z.object({
    enabled: z.boolean(),
    timezone: z.string().min(1, t('botForm.validation.timezoneRequired')),
    schedule: z.array(intervalSchema),
    exceptions: z.array(exceptionSchema),
  });

  const channelSchema = z.object({
    channel: z.enum(['whatsapp', 'instagram', 'messenger', 'webchat']),
    enabled: z.boolean(),
    timezone: z.string().min(1, t('botForm.validation.timezoneRequired')),
    schedule: z.array(intervalSchema),
    exceptions: z.array(exceptionSchema),
  });

  const validateExceptions = (
    exceptions: { date: string; closed: boolean; startTime: string | null; endTime: string | null }[],
    path: (string | number)[],
    context: z.RefinementCtx,
  ) => {
    const seen = new Set<string>();
    exceptions.forEach((exception, index) => {
      if (seen.has(exception.date)) {
        context.addIssue({ code: 'custom', path: [...path, index, 'date'], message: t('botForm.validation.exceptionDuplicate') });
      }
      seen.add(exception.date);

      if (!exception.closed) {
        if (!exception.startTime || !exception.endTime) {
          context.addIssue({ code: 'custom', path: [...path, index, 'startTime'], message: t('botForm.validation.exceptionTimes') });
        } else if (exception.startTime >= exception.endTime) {
          context.addIssue({ code: 'custom', path: [...path, index, 'endTime'], message: t('botForm.validation.scheduleOrder') });
        }
      }
    });
  };

  const validateSchedule = (
    schedule: { startTime: string; endTime: string }[],
    path: (string | number)[],
    context: z.RefinementCtx,
    requiredMessage: string,
  ) => {
    if (schedule.length === 0) {
      context.addIssue({ code: 'custom', path, message: requiredMessage });
    }
    schedule.forEach((interval, index) => {
      if (interval.startTime >= interval.endTime) {
        context.addIssue({ code: 'custom', path: [...path, index, 'endTime'], message: t('botForm.validation.scheduleOrder') });
      }
    });
  };

  return z
    .object({
      botName: z.string().min(BOT_LIMITS.nameMin, t('botForm.validation.nameMin')).max(BOT_LIMITS.nameMax, t('botForm.validation.nameMax')),
      tone: z.enum(BOT_TONES, { message: t('botForm.validation.toneRequired') }),
      language: z.string().min(2, t('botForm.validation.languageRequired')),
      welcomeMessage: z.string().min(BOT_LIMITS.welcomeMin, t('botForm.validation.welcomeMin')).max(BOT_LIMITS.welcomeMax, t('botForm.validation.welcomeMax')),

      shippingPolicy: z.string().max(BOT_LIMITS.policyMax, t('botForm.validation.shippingMax')),
      returnPolicy: z.string().max(BOT_LIMITS.policyMax, t('botForm.validation.returnMax')),
      businessHours: weeklySchema,
      outsideHoursMessage: z.string().max(BOT_LIMITS.messageMax, t('botForm.validation.outsideMax')),

      autoHandoffEnabled: z.boolean(),
      maxUnansweredMessages: z.number().min(BOT_LIMITS.retriesMin, t('botForm.validation.retriesMin')).max(BOT_LIMITS.retriesMax, t('botForm.validation.retriesMax')),
      handoffTriggers: z.array(z.string()),
      handoffMessage: z.string().max(BOT_LIMITS.messageMax, t('botForm.validation.handoffMax')),
      handoffHours: weeklySchema.extend({ channels: z.array(channelSchema) }),
      outsideHandoffMessage: z.string().max(BOT_LIMITS.messageMax, t('botForm.validation.handoffMax')),
      callbackEnabled: z.boolean(),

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
    })
    .superRefine((values, context) => {
      // Los mensajes y horarios solo son obligatorios cuando la función que los usa está activa.
      if (values.businessHours.enabled) {
        validateSchedule(values.businessHours.schedule, ['businessHours', 'schedule'], context, t('botForm.validation.scheduleRequired'));
        validateExceptions(values.businessHours.exceptions, ['businessHours', 'exceptions'], context);
        if (values.outsideHoursMessage.trim().length < BOT_LIMITS.welcomeMin) {
          context.addIssue({ code: 'custom', path: ['outsideHoursMessage'], message: t('botForm.validation.outsideRequired') });
        }
      }

      if (values.autoHandoffEnabled) {
        if (values.handoffTriggers.length === 0) {
          context.addIssue({ code: 'custom', path: ['handoffTriggers'], message: t('botForm.validation.triggersMin') });
        }
        if (values.handoffMessage.trim().length < BOT_LIMITS.welcomeMin) {
          context.addIssue({ code: 'custom', path: ['handoffMessage'], message: t('botForm.validation.handoffMin') });
        }
      }

      if (values.handoffHours.enabled) {
        validateSchedule(values.handoffHours.schedule, ['handoffHours', 'schedule'], context, t('botForm.validation.handoffScheduleRequired'));
        validateExceptions(values.handoffHours.exceptions, ['handoffHours', 'exceptions'], context);
        if (values.outsideHandoffMessage.trim().length < BOT_LIMITS.welcomeMin) {
          context.addIssue({ code: 'custom', path: ['outsideHandoffMessage'], message: t('botForm.validation.handoffOutsideRequired') });
        }

        values.handoffHours.channels.forEach((channel, channelIndex) => {
          if (!channel.enabled) return;
          validateSchedule(
            channel.schedule,
            ['handoffHours', 'channels', channelIndex, 'schedule'],
            context,
            t('botForm.validation.handoffScheduleRequired'),
          );
          validateExceptions(channel.exceptions, ['handoffHours', 'channels', channelIndex, 'exceptions'], context);
        });
      }
    });
};

export type BotConfigFormValues = z.infer<ReturnType<typeof createBotConfigSchema>>;
