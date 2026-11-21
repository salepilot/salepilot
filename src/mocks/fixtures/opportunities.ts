import type { components } from '@/shared/api';
import { conversationsFixture, conversationMessagesFixture } from './conversations';
import { ordersFixture } from './orders';

/**
 * Oportunidades del pipeline tal como las define el contrato (api/openapi.yaml: Opportunity).
 * Son datos derivados de conversaciones, contactos y pedidos existentes: el servidor (aquí el mock)
 * clasifica la intención, deriva la señal y calcula la próxima acción y el estado. El front solo refleja.
 */
export type OpportunityFixture = components['schemas']['Opportunity'];

/** Indicios de intención según el contenido real del mensaje del cliente (sin inventar ventas). */
const intentKeywords: { intent: OpportunityFixture['intent']; words: string[] }[] = [
  { intent: 'shipping', words: ['envío', 'envíos'] },
  { intent: 'complaint', words: ['cambiar', 'devol', 'queja'] },
  { intent: 'payment', words: ['pago', 'factura', 'pagar'] },
  { intent: 'catalog', words: ['juguete', 'regalo', 'bloque', 'disponible', 'recomiend', 'años'] },
];

const classifyIntent = (text: string): OpportunityFixture['intent'] => {
  const normalized = text.toLowerCase();
  return intentKeywords.find((entry) => entry.words.some((word) => normalized.includes(word)))?.intent ?? 'other';
};

/** Pregunta del cliente dentro de la conversación (el último mensaje entrante). */
const customerQuestion = (conversationId: string): string => {
  const messages = conversationMessagesFixture[conversationId] ?? [];
  const inbound = messages.find((message) => message.direction === 'inbound');
  return inbound?.content ?? '';
};

const TODAY_WINDOW = 5;

export const opportunitiesFixture: OpportunityFixture[] = conversationsFixture.map((conversation, index) => {
  const linkedOrders = ordersFixture.filter((order) => order.conversationId === conversation.id);
  const won = linkedOrders.some((order) => order.paymentStatus === 'paid');
  const hasPendingOrder = linkedOrders.some((order) => order.paymentStatus === 'pending');
  const unreplied = conversation.lastMessageDirection === 'inbound';

  const intent = classifyIntent(customerQuestion(conversation.id));
  const signal: OpportunityFixture['signal'] = conversation.handoffReason
    ? 'handoff_reason'
    : unreplied
      ? 'unreplied'
      : conversation.tags.length > 0
        ? 'tag'
        : 'none';
  const nextAction: OpportunityFixture['nextAction'] = won
    ? 'none'
    : hasPendingOrder
      ? 'charge'
      : unreplied
        ? 'reply'
        : 'none';
  const status: OpportunityFixture['status'] = won ? 'won' : index < TODAY_WINDOW ? 'new' : 'active';
  const updatedAt = conversation.lastMessageAt;

  return {
    id: `opp_${8000 + index}`,
    conversationId: conversation.id,
    contactId: conversation.contactId,
    contactName: conversation.contactName,
    contactPhone: conversation.contactPhone,
    intent,
    signal,
    nextAction,
    status,
    createdAt: updatedAt,
    updatedAt,
  };
});
