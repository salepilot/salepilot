import type { TranslationKey } from '@/shared/i18n/types';
import { BOT_TABS } from '../api/bot.constants';
import type { BotConfigFormValues } from './validation';

/** Campos del formulario a los que se puede saltar desde un mensaje del chat de prueba. */
export type BotFieldKey =
  | 'tone'
  | 'welcomeMessage'
  | 'shippingPolicy'
  | 'returnPolicy'
  | 'businessHours'
  | 'outsideHoursMessage'
  | 'maxUnansweredMessages'
  | 'handoffTriggers'
  | 'handoffMessage'
  | 'handoffHours'
  | 'outsideHandoffMessage'
  | 'maxDiscountPercentage'
  | 'forbiddenTopics'
  | 'quickReplies';

export const BOT_FIELD_ATTRIBUTE = 'data-bot-field';

/** Parámetro de la dirección que pide enfocar un campo al volver a la ficha (se limpia después de usarlo). */
export const BOT_FOCUS_PARAM = 'focus';

/** Marca el contenedor del campo para encontrarlo sin depender de textos ni de la estructura interna. */
export const botFieldProps = (field: BotFieldKey): Record<typeof BOT_FIELD_ATTRIBUTE, BotFieldKey> => ({ [BOT_FIELD_ATTRIBUTE]: field });

/** Pestaña donde vive cada campo. */
export const BOT_FIELD_TAB: Record<BotFieldKey, (typeof BOT_TABS)[keyof typeof BOT_TABS]> = {
  tone: BOT_TABS.identity,
  welcomeMessage: BOT_TABS.identity,
  shippingPolicy: BOT_TABS.rules,
  returnPolicy: BOT_TABS.rules,
  businessHours: BOT_TABS.rules,
  outsideHoursMessage: BOT_TABS.rules,
  maxUnansweredMessages: BOT_TABS.handoff,
  handoffTriggers: BOT_TABS.handoff,
  handoffMessage: BOT_TABS.handoff,
  handoffHours: BOT_TABS.handoff,
  outsideHandoffMessage: BOT_TABS.handoff,
  maxDiscountPercentage: BOT_TABS.guardrails,
  forbiddenTopics: BOT_TABS.guardrails,
  quickReplies: BOT_TABS.replies,
};

/** Pestaña de cada campo del formulario (para llevar a quien guarda a la primera con errores). */
export const BOT_FORM_FIELD_TAB: Record<keyof BotConfigFormValues, (typeof BOT_TABS)[keyof typeof BOT_TABS]> = {
  botName: BOT_TABS.identity,
  tone: BOT_TABS.identity,
  language: BOT_TABS.identity,
  welcomeMessage: BOT_TABS.identity,
  shippingPolicy: BOT_TABS.rules,
  returnPolicy: BOT_TABS.rules,
  businessHours: BOT_TABS.rules,
  outsideHoursMessage: BOT_TABS.rules,
  autoHandoffEnabled: BOT_TABS.handoff,
  maxUnansweredMessages: BOT_TABS.handoff,
  handoffTriggers: BOT_TABS.handoff,
  handoffMessage: BOT_TABS.handoff,
  handoffHours: BOT_TABS.handoff,
  outsideHandoffMessage: BOT_TABS.handoff,
  callbackEnabled: BOT_TABS.handoff,
  quickReplies: BOT_TABS.replies,
  whatsappTemplates: BOT_TABS.replies,
  forbiddenTopics: BOT_TABS.guardrails,
  maxDiscountPercentage: BOT_TABS.guardrails,
};

export const BOT_FIELD_LABEL: Record<BotFieldKey, TranslationKey> = {
  tone: 'botForm.simulator.fields.tone',
  welcomeMessage: 'botForm.simulator.fields.welcomeMessage',
  shippingPolicy: 'botForm.simulator.fields.shippingPolicy',
  returnPolicy: 'botForm.simulator.fields.returnPolicy',
  businessHours: 'botForm.simulator.fields.businessHours',
  outsideHoursMessage: 'botForm.simulator.fields.outsideHoursMessage',
  maxUnansweredMessages: 'botForm.simulator.fields.maxUnansweredMessages',
  handoffTriggers: 'botForm.simulator.fields.handoffTriggers',
  handoffMessage: 'botForm.simulator.fields.handoffMessage',
  handoffHours: 'botForm.simulator.fields.handoffHours',
  outsideHandoffMessage: 'botForm.simulator.fields.outsideHandoffMessage',
  maxDiscountPercentage: 'botForm.simulator.fields.maxDiscountPercentage',
  forbiddenTopics: 'botForm.simulator.fields.forbiddenTopics',
  quickReplies: 'botForm.simulator.fields.quickReplies',
};

/** Valida el parámetro `focus` antes de convertirlo en un pedido de foco. */
export const isBotFieldKey = (value: string): value is BotFieldKey =>
  Object.prototype.hasOwnProperty.call(BOT_FIELD_LABEL, value);

/** Pedido de salto desde el chat al formulario; `nonce` permite repetir el mismo campo. */
export interface BotFieldFocusRequest {
  field: BotFieldKey;
  nonce: number;
}
