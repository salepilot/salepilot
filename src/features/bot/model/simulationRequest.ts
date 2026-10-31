import type { components } from '@/shared/api';
import type { BotConfigFormValues } from './validation';

export type SimulationRequest = components['schemas']['BotSimulationRequest'];
export type SimulationReply = components['schemas']['BotSimulationReply'];

/** Puerto del simulador con IA: la UI depende de esto, no de fetch (la implementación llama al contrato). */
export interface AiReplyPort {
  reply: (request: SimulationRequest) => Promise<SimulationReply>;
}

/** Borrador del formulario en la forma que pide el contrato (solo lo que el bot usa para responder). */
export const toSimulationDraft = (values: BotConfigFormValues): SimulationRequest['draft'] => ({
  botName: values.botName,
  tone: values.tone,
  language: values.language,
  welcomeMessage: values.welcomeMessage,
  shippingPolicy: values.shippingPolicy,
  returnPolicy: values.returnPolicy,
  outsideHoursMessage: values.outsideHoursMessage,
  businessHoursEnabled: values.businessHours.enabled,
  autoHandoffEnabled: values.autoHandoffEnabled,
  maxUnansweredMessages: values.maxUnansweredMessages,
  handoffTriggers: values.handoffTriggers,
  handoffMessage: values.handoffMessage,
  handoffHoursEnabled: values.handoffHours.enabled,
  outsideHandoffMessage: values.outsideHandoffMessage,
  forbiddenTopics: values.forbiddenTopics,
  maxDiscountPercentage: values.maxDiscountPercentage,
});
