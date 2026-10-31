import type { TranslationKey } from '@/shared/i18n/types';
import type { BotConfigFormValues } from './validation';
import type { BotFieldKey } from './botFields.constants';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

/** Qué quiso responder el bot; el texto se calcula al mostrarlo, así cambiar la configuración actualiza el chat. */
export type BotIntent =
  | { kind: 'welcome' | 'outsideHours' | 'handoff' | 'deferredHandoff' | 'retriesExceeded' | 'forbidden' | 'discount' | 'shipping' | 'returns' }
  | { kind: 'quickReply'; replyId: string }
  | { kind: 'fallback'; customerText: string };

export type BotIntentKind = BotIntent['kind'];
/** Casos que se pueden forzar desde los botones de prueba. */
export type ScenarioKind = Exclude<BotIntentKind, 'quickReply' | 'fallback'>;

export type BotReplyTone = 'normal' | 'handoff' | 'unconfigured';

export interface BotReply {
  text: string;
  tone: BotReplyTone;
}

interface DecisionContext {
  outsideHours: boolean;
  /** El equipo humano no está disponible; el bot sigue vendiendo y avisa cuándo vuelve. */
  outsideHandoffHours: boolean;
  previousFallbacks: number;
}

const GREETING_WORDS = ['hola', 'buenas', 'buenos dias', 'buenas tardes'];
const DISCOUNT_WORDS = ['descuento', 'rebaja', 'precio'];
const SHIPPING_WORDS = ['envio', 'despacho', 'entrega'];
const RETURN_WORDS = ['devolucion', 'cambio', 'garantia'];
const QUICK_REPLY_PREVIEW_LENGTH = 10;
const ACCENTS = /[̀-ͯ]/g;

const normalize = (text: string): string => text.normalize('NFD').replace(ACCENTS, '').toLowerCase().trim();
const matchesAny = (text: string, words: readonly string[]): boolean => words.some((word) => text.includes(word));
const mentions = (text: string, words: readonly string[]): boolean => words.some((word) => normalize(word) && text.includes(normalize(word)));

/** Decide la intención del bot con las mismas reglas que la configuración (sin IA ni condiciones inventadas). */
export const decideIntent = (customerText: string, config: BotConfigFormValues, context: DecisionContext): BotIntent => {
  const text = normalize(customerText);

  if (context.outsideHours) return { kind: 'outsideHours' };
  const outsideHumanHours = context.outsideHandoffHours && config.handoffHours.enabled;
  if (mentions(text, config.handoffTriggers)) return { kind: outsideHumanHours ? 'deferredHandoff' : 'handoff' };
  if (mentions(text, config.forbiddenTopics)) return { kind: 'forbidden' };
  if (matchesAny(text, GREETING_WORDS)) return { kind: 'welcome' };
  if (matchesAny(text, DISCOUNT_WORDS)) return { kind: 'discount' };
  if (matchesAny(text, SHIPPING_WORDS)) return { kind: 'shipping' };
  if (matchesAny(text, RETURN_WORDS)) return { kind: 'returns' };

  const quickReply = config.quickReplies.find(
    (reply) => text.includes(normalize(reply.shortcut)) || text.includes(normalize(reply.text).substring(0, QUICK_REPLY_PREVIEW_LENGTH)),
  );
  if (quickReply) return { kind: 'quickReply', replyId: quickReply.id };

  if (config.autoHandoffEnabled && context.previousFallbacks + 1 >= config.maxUnansweredMessages) {
    return { kind: outsideHumanHours ? 'deferredHandoff' : 'retriesExceeded' };
  }
  return { kind: 'fallback', customerText };
};

/** Campo del formulario que decide esta respuesta: a él se salta desde el chat para editarlo. */
export const fieldForIntent = (intent: BotIntent, config: BotConfigFormValues): BotFieldKey => {
  switch (intent.kind) {
    case 'welcome':
      return 'welcomeMessage';
    case 'outsideHours':
      return config.businessHours.enabled ? 'outsideHoursMessage' : 'businessHours';
    case 'handoff':
      return 'handoffMessage';
    case 'deferredHandoff':
      return config.outsideHandoffMessage.trim() ? 'outsideHandoffMessage' : 'handoffHours';
    case 'retriesExceeded':
      return 'maxUnansweredMessages';
    case 'forbidden':
      return 'forbiddenTopics';
    case 'discount':
      return 'maxDiscountPercentage';
    case 'shipping':
      return 'shippingPolicy';
    case 'returns':
      return 'returnPolicy';
    case 'quickReply':
      return 'quickReplies';
    case 'fallback':
      return 'tone';
  }
};

/** Texto de la respuesta con la configuración vigente; si falta el dato lo dice, nunca lo inventa. */
export const resolveReply = (intent: BotIntent, config: BotConfigFormValues, t: Translate, toneLabel: string): BotReply => {
  const missing = (detail: string): BotReply => ({ text: t('botForm.simulator.unconfigured', { detail }), tone: 'unconfigured' });
  const filled = (value: string, detail: string, tone: BotReplyTone = 'normal'): BotReply => (value.trim() ? { text: value, tone } : missing(detail));

  switch (intent.kind) {
    case 'welcome':
      return filled(config.welcomeMessage, t('botForm.simulator.welcomeMissing'));
    case 'outsideHours':
      return config.businessHours.enabled
        ? filled(config.outsideHoursMessage, t('botForm.simulator.outsideHoursMissing'))
        : missing(t('botForm.simulator.outsideHoursOff'));
    case 'handoff':
      return filled(config.handoffMessage, t('botForm.simulator.handoffMissing'), 'handoff');
    case 'deferredHandoff':
      return config.handoffHours.enabled
        ? filled(config.outsideHandoffMessage, t('botForm.simulator.outsideHandoffMissing'))
        : missing(t('botForm.simulator.outsideHandoffOff'));
    case 'retriesExceeded':
      return config.handoffMessage.trim()
        ? { text: t('botForm.simulator.retriesExceeded', { message: config.handoffMessage, count: config.maxUnansweredMessages }), tone: 'handoff' }
        : missing(t('botForm.simulator.handoffMissing'));
    case 'forbidden':
      return config.forbiddenTopics.some((topic) => topic.trim()) ? { text: t('botForm.simulator.forbidden'), tone: 'normal' } : missing(t('botForm.simulator.noTopics'));
    case 'discount':
      return {
        text: config.maxDiscountPercentage > 0 ? t('botForm.simulator.discount', { value: config.maxDiscountPercentage }) : t('botForm.simulator.noDiscount'),
        tone: 'normal',
      };
    case 'shipping':
      return filled(config.shippingPolicy, t('botForm.simulator.shippingMissing'));
    case 'returns':
      return filled(config.returnPolicy, t('botForm.simulator.returnsMissing'));
    case 'quickReply': {
      const reply = config.quickReplies.find((item) => item.id === intent.replyId);
      return reply ? filled(reply.text, t('botForm.simulator.quickReplyMissing')) : missing(t('botForm.simulator.quickReplyMissing'));
    }
    case 'fallback':
      return { text: t('botForm.simulator.fallback', { text: intent.customerText, tone: toneLabel }), tone: 'normal' };
  }
};
