import type { components } from '@/shared/api';
import type { TranslationKey } from '@/shared/i18n/types';

export type OpportunityDto = components['schemas']['Opportunity'];

/** Entitlement que enriquece los chats con la oportunidad; sin él no se consulta ni se muestra. */
export const PIPELINE_FEATURE = 'crm.pipeline' as const;

export const OPPORTUNITY_INTENT_LABEL: Record<OpportunityDto['intent'], TranslationKey> = {
  catalog: 'opportunity.intent.catalog',
  shipping: 'opportunity.intent.shipping',
  payment: 'opportunity.intent.payment',
  complaint: 'opportunity.intent.complaint',
  other: 'opportunity.intent.other',
};

export const OPPORTUNITY_SIGNAL_LABEL: Record<OpportunityDto['signal'], TranslationKey> = {
  handoff_reason: 'opportunity.signal.handoff_reason',
  tag: 'opportunity.signal.tag',
  unreplied: 'opportunity.signal.unreplied',
  none: 'opportunity.signal.none',
};

export const OPPORTUNITY_NEXT_ACTION_LABEL: Record<OpportunityDto['nextAction'], TranslationKey> = {
  reply: 'opportunity.nextAction.reply',
  charge: 'opportunity.nextAction.charge',
  await_payment: 'opportunity.nextAction.await_payment',
  none: 'opportunity.nextAction.none',
};

export const OPPORTUNITY_STATUS_LABEL: Record<OpportunityDto['status'], TranslationKey> = {
  new: 'opportunity.status.new',
  active: 'opportunity.status.active',
  won: 'opportunity.status.won',
  lost: 'opportunity.status.lost',
};

export const OPPORTUNITY_STATUS_VARIANT: Record<OpportunityDto['status'], 'success' | 'warning' | 'info' | 'danger' | 'neutral' | 'primary'> = {
  new: 'info',
  active: 'primary',
  won: 'success',
  lost: 'neutral',
};

export const EMPTY_CONVERSATION_OPPORTUNITY_ERROR = 'Respuesta vacía del servidor (oportunidad)';

/** Clave de consulta de la oportunidad por conversación. */
export const conversationOpportunityKey = (conversationId: string): readonly [string, string, string] =>
  ['opportunities', 'by-conversation', conversationId] as const;

/** Clave de consulta del mapa de oportunidades de la bandeja (todas, para enriquecer cada fila). */
export const conversationOpportunityListKey = (): readonly [string, string, string] =>
  ['opportunities', 'list', 'by-conversation'] as const;
