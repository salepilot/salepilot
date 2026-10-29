export type ConversationStatusFilter = 'closed' | 'bot_active' | 'waiting_agent' | 'agent_active';
export type ConversationChannelFilter = 'whatsapp' | 'instagram' | 'messenger' | 'web_chat';

export interface ConversationListFilters {
  status?: ConversationStatusFilter | undefined;
  channel?: ConversationChannelFilter | undefined;
  q?: string | undefined;
}

export const conversationKeys = {
  all: ['conversations'] as const,
  lists: () => [...conversationKeys.all, 'list'] as const,
  list: (filters: ConversationListFilters = {}) => [...conversationKeys.lists(), filters] as const,
  details: () => [...conversationKeys.all, 'detail'] as const,
  detail: (id: string) => [...conversationKeys.details(), id] as const,
  messagesLists: () => [...conversationKeys.all, 'messages'] as const,
  messages: (conversationId: string) => [...conversationKeys.messagesLists(), conversationId] as const,
};
