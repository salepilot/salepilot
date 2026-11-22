import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { conversationKeys, type ConversationListFilters } from './queryKeys';
import {
  mapConversationDtoToViewModel,
  mapMessageDtoToViewModel,
  type ConversationViewModel,
  type MessageViewModel,
} from './mappers';
import { CONVERSATIONS_PAGE_SIZE, EMPTY_CONVERSATION_ERROR, MESSAGES_PAGE_SIZE } from './conversations.constants';

export interface ConversationsPage {
  items: ConversationViewModel[];
  nextCursor: string | null;
}

export interface MessagesPage {
  items: MessageViewModel[];
  nextCursor: string | null;
}

export const useConversationsList = (filters: ConversationListFilters = {}, enabled = true) =>
  useInfiniteQuery<ConversationsPage, Error, { pages: ConversationsPage[]; pageParams: (string | null)[] }, ReturnType<typeof conversationKeys.list>, string | null>({
    queryKey: conversationKeys.list(filters),
    initialPageParam: null,
    queryFn: async ({ pageParam }) => {
      const { data } = await apiClient.GET('/conversations', {
        params: {
          query: {
            ...(filters.status ? { status: filters.status } : {}),
            ...(filters.channel ? { channel: filters.channel } : {}),
            ...(filters.assignee ? { assignee: filters.assignee } : {}),
            ...(filters.sort ? { sort: filters.sort } : {}),
            ...(filters.unreplied ? { unreplied: true } : {}),
            ...(filters.contactId ? { contactId: filters.contactId } : {}),
            ...(filters.q ? { q: filters.q } : {}),
            ...(pageParam ? { cursor: pageParam } : {}),
            limit: CONVERSATIONS_PAGE_SIZE,
          },
        },
      });
      if (!data) throw new Error(EMPTY_CONVERSATION_ERROR);
      return { items: data.items.map(mapConversationDtoToViewModel), nextCursor: data.nextCursor };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 15_000,
    // Un filtro nuevo no vuelve al esqueleto: se atenúa la lista vigente hasta que llegue la nueva.
    placeholderData: keepPreviousData,
    enabled,
  });

export const useConversation = (id: string | undefined) =>
  useQuery<ConversationViewModel, Error>({
    queryKey: conversationKeys.detail(id ?? ''),
    queryFn: async () => {
      if (!id) throw new Error(EMPTY_CONVERSATION_ERROR);
      const { data } = await apiClient.GET('/conversations/{id}', { params: { path: { id } } });
      if (!data) throw new Error(EMPTY_CONVERSATION_ERROR);
      return mapConversationDtoToViewModel(data);
    },
    enabled: Boolean(id),
    staleTime: 30_000,
  });

/** La primera página es la más reciente y `nextCursor` apunta a mensajes anteriores. */
export const useConversationMessages = (conversationId: string | undefined) =>
  useInfiniteQuery<MessagesPage, Error, { pages: MessagesPage[]; pageParams: (string | null)[] }, ReturnType<typeof conversationKeys.messages>, string | null>({
    queryKey: conversationKeys.messages(conversationId ?? ''),
    initialPageParam: null,
    queryFn: async ({ pageParam }) => {
      if (!conversationId) throw new Error(EMPTY_CONVERSATION_ERROR);
      const { data } = await apiClient.GET('/conversations/{id}/messages', {
        params: {
          path: { id: conversationId },
          query: { ...(pageParam ? { cursor: pageParam } : {}), limit: MESSAGES_PAGE_SIZE },
        },
      });
      if (!data) throw new Error(EMPTY_CONVERSATION_ERROR);
      return { items: data.items.map(mapMessageDtoToViewModel), nextCursor: data.nextCursor };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(conversationId),
    staleTime: 10_000,
  });
