import { newId } from '../../../shared/ids.js';
import { MESSAGE_TEXT_MAX } from '../domain/rules.js';
import type { ConversationRecord, MessageRecord } from '../domain/types.js';
import { applyHandoff } from './handoff.js';
import { applyInbound, type ConversationDeps } from './useCases.js';

/**
 * Conversaciones del asistente de la tienda: quien visita no se identifica, así que no hay contacto ni teléfono. Entran a
 * la bandeja como cualquier otra para que el equipo pueda atenderlas.
 */

const VISITOR_NAME = 'Visitante de la tienda';
/** Mensajes recientes donde se buscan las respuestas a un mensaje. */
const RECENT_MESSAGES = 20;

export const findVisitorConversation = async (deps: ConversationDeps, tenantId: string, id: string): Promise<ConversationRecord | null> => {
  const conversation = await deps.store.find(tenantId, id);
  return conversation?.channel === 'store_assistant' ? conversation : null;
};

export const openVisitorConversation = async (deps: ConversationDeps, tenantId: string): Promise<ConversationRecord> => {
  const id = newId('cnv');
  const now = deps.clock.now();
  const mode = await deps.bot.mode(tenantId);
  const conversation: ConversationRecord = {
    id,
    tenantId,
    // Identificador propio de la conversación: no apunta a un contacto y no choca con otras visitas.
    contactId: `visitor_${id}`,
    contactName: VISITOR_NAME,
    contactPhone: '',
    searchText: VISITOR_NAME.toLowerCase(),
    channel: 'store_assistant',
    channelId: null,
    status: mode === 'active' ? 'bot_active' : 'waiting_agent',
    assigneeId: null,
    unreadCount: 0,
    lastMessageAt: now,
    lastMessagePreview: '',
    lastMessageDirection: 'inbound',
    awaitingReplySince: null,
    whatsappWindowEndsAt: null,
    tags: [],
    handoffReason: null,
    handoffRequestedAt: null,
    handoffDeferred: false,
    callbackOffered: false,
    callbackRequestedAt: null,
    callbackPreferredAt: null,
    botUnanswered: 0,
    botLockedAt: null,
    inboundSeq: 0,
    botSeenSeq: 0,
    botPending: false,
    createdAt: now,
    updatedAt: now,
  };
  await deps.store.insert(conversation);
  return conversation;
};

/** Guarda lo que escribió quien visita, sin disparar el bot en segundo plano: el asistente lo atiende en la misma petición. */
export const receiveVisitorMessage = async (deps: ConversationDeps, conversation: ConversationRecord, text: string): Promise<string> => {
  const message: MessageRecord = {
    id: newId('msg'),
    tenantId: conversation.tenantId,
    conversationId: conversation.id,
    direction: 'inbound',
    author: 'customer',
    type: 'text',
    content: text.slice(0, MESSAGE_TEXT_MAX),
    mediaUrl: null,
    deliveryStatus: null,
    failureCode: null,
    providerMessageId: null,
    createdAt: deps.clock.now(),
  };
  await deps.store.insertMessage(message);
  await applyInbound({ ...deps, botDispatch: { inbound: () => undefined } }, conversation, message);
  return message.id;
};

/** Respuestas (del bot o del equipo) posteriores a un mensaje. */
export const repliesAfter = async (deps: ConversationDeps, tenantId: string, id: string, messageId: string): Promise<MessageRecord[]> => {
  const { items } = await deps.store.listMessages(tenantId, id, { limit: RECENT_MESSAGES });
  const ordered = [...items].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const from = ordered.findIndex((message) => message.id === messageId);
  return ordered.slice(from + 1).filter((message) => message.author === 'bot' || message.author === 'agent');
};

/** Un mensaje reciente de la conversación, para el flujo en vivo. */
export const recentMessage = async (deps: ConversationDeps, tenantId: string, id: string, messageId: string): Promise<MessageRecord | null> => {
  const { items } = await deps.store.listMessages(tenantId, id, { limit: RECENT_MESSAGES });
  return items.find((message) => message.id === messageId) ?? null;
};

/** Quien visita pide una persona: pasa a la cola del equipo. Si ya la atiende alguien, no cambia nada. */
export const requestVisitorHandoff = async (deps: ConversationDeps, conversation: ConversationRecord): Promise<ConversationRecord> => {
  if (conversation.status === 'bot_active') {
    await applyHandoff(deps, conversation, { reason: 'customer_request', deferred: false, callbackOffered: false, notice: null });
  }
  return (await deps.store.find(conversation.tenantId, conversation.id)) ?? conversation;
};
