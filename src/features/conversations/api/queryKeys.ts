import type { components } from '@/shared/api';

export const CONVERSATION_STATUSES = ['closed', 'bot_active', 'waiting_agent', 'agent_active'] as const;
export type ConversationStatusFilter = (typeof CONVERSATION_STATUSES)[number];

export const parseStatusFilter = (value: string | null | undefined): ConversationStatusFilter | 'all' =>
  CONVERSATION_STATUSES.find((status) => status === value) ?? 'all';

export type ConversationChannel = components['schemas']['Conversation']['channel'];
export type ConversationSort = 'newest' | 'oldest';

export const parseConversationSort = (value: string | null | undefined): ConversationSort =>
  value === 'oldest' ? 'oldest' : 'newest';

export interface ConversationListFilters {
  status?: ConversationStatusFilter | undefined;
  channel?: ConversationChannel | undefined;
  assignee?: string | undefined;
  sort?: ConversationSort | undefined;
  unreplied?: boolean | undefined;
  q?: string | undefined;
}

/** Mensajes sin enviar de un hilo. Fuera de la raíz `conversations`: los avisos del servidor no los borran. */
export const failedMessagesKey = (conversationId: string) => ['failed-messages', conversationId] as const;

export const conversationKeys = {
  all: ['conversations'] as const,
  lists: () => [...conversationKeys.all, 'list'] as const,
  list: (filters: ConversationListFilters = {}) => [...conversationKeys.lists(), filters] as const,
  assignees: () => [...conversationKeys.all, 'assignees'] as const,
  details: () => [...conversationKeys.all, 'detail'] as const,
  detail: (id: string) => [...conversationKeys.details(), id] as const,
  messagesLists: () => [...conversationKeys.all, 'messages'] as const,
  messages: (conversationId: string) => [...conversationKeys.messagesLists(), conversationId] as const,
};

/**
 * Pedidos de un contacto, leídos desde el chat. La raíz `orders` es la que invalida el evento
 * `order:created` (REALTIME_QUERY_ROOTS.orders), así el contador se actualiza sin recargar.
 */
export const contactOrdersKey = (contactId: string) => ['orders', 'by-contact', contactId] as const;
