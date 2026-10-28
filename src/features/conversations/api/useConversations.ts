import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { conversationKeys, type ConversationListFilters } from './queryKeys';
import {
  mapConversationDtoToViewModel,
  mapMessageDtoToViewModel,
  type ConversationViewModel,
  type MessageViewModel,
} from './mappers';

export interface ConversationsPage {
  items: ConversationViewModel[];
  nextCursor?: string | null | undefined;
}

export interface MessagesPage {
  items: MessageViewModel[];
  nextCursor?: string | null | undefined;
}

export const useConversationsList = (filters: ConversationListFilters = {}) => {
  return useInfiniteQuery<ConversationsPage, Error>({
    queryKey: conversationKeys.list(filters),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const response = await apiClient.GET('/conversations', {
        params: {
          query: {
            status: filters.status,
            channel: filters.channel,
            q: filters.q || undefined,
            cursor: (pageParam as string | null) || undefined,
            limit: 20,
          },
        },
      });

      if (response.error || !response.data) {
        throw new Error('Error al cargar conversaciones');
      }

      return {
        items: response.data.items.map(mapConversationDtoToViewModel),
        nextCursor: response.data.nextCursor ?? null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
    staleTime: 15_000,
  });
};

export const useConversation = (id: string | undefined) => {
  return useQuery<ConversationViewModel | null, Error>({
    queryKey: conversationKeys.detail(id || ''),
    queryFn: async () => {
      if (!id) return null;
      const response = await apiClient.GET('/conversations/{id}', {
        params: {
          path: { id },
        },
      });

      if (response.error || !response.data) {
        throw new Error('Error al cargar conversación');
      }

      return mapConversationDtoToViewModel(response.data);
    },
    enabled: Boolean(id),
    staleTime: 30_000,
  });
};

export const useConversationMessages = (conversationId: string | undefined) => {
  return useInfiniteQuery<MessagesPage, Error>({
    queryKey: conversationKeys.messages(conversationId || ''),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      if (!conversationId) {
        return { items: [], nextCursor: null };
      }

      const response = await apiClient.GET('/conversations/{id}/messages', {
        params: {
          path: { id: conversationId },
          query: {
            cursor: (pageParam as string | null) || undefined,
            limit: 30,
          },
        },
      });

      if (response.error || !response.data) {
        throw new Error('Error al cargar mensajes');
      }

      return {
        items: response.data.items.map(mapMessageDtoToViewModel),
        nextCursor: response.data.nextCursor ?? null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
    enabled: Boolean(conversationId),
    staleTime: 10_000,
  });
};
