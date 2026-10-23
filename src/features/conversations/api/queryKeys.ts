export interface ConversationListFilters {
  status?: string | undefined;
  channel?: string | undefined;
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
