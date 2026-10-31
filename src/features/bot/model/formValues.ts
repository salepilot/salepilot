import type { BotConfigViewModel } from '../api/mappers';
import type { BotConfigFormValues } from './validation';

/** Valores del formulario a partir de la configuración que entrega el servidor. */
export const toFormValues = (config: BotConfigViewModel): BotConfigFormValues => ({
  botName: config.botName,
  tone: config.tone,
  language: config.language,
  welcomeMessage: config.welcomeMessage,
  shippingPolicy: config.shippingPolicy,
  returnPolicy: config.returnPolicy,
  businessHours: config.businessHours,
  outsideHoursMessage: config.outsideHoursMessage,
  autoHandoffEnabled: config.autoHandoffEnabled,
  maxUnansweredMessages: config.maxUnansweredMessages,
  handoffTriggers: config.handoffTriggers,
  handoffMessage: config.handoffMessage,
  handoffHours: config.handoffHours,
  outsideHandoffMessage: config.outsideHandoffMessage,
  callbackEnabled: config.callbackEnabled,
  quickReplies: config.quickReplies,
  whatsappTemplates: config.whatsappTemplates,
  forbiddenTopics: config.forbiddenTopics,
  maxDiscountPercentage: config.maxDiscountPercentage,
});
