import { useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { conversationKeys } from './queryKeys';
import {
  mapMessageDtoToViewModel,
  type MessageViewModel,
  type ConversationViewModel,
} from './mappers';
import type { MessagesPage } from './useConversations';

export const useSendMessage = (conversationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (text: string) => {
      const response = await apiClient.POST('/conversations/{id}/messages', {
        params: { path: { id: conversationId } },
        body: { text },
      });

      if (response.error || !response.data) {
        throw new Error('Error al enviar mensaje');
      }

      return mapMessageDtoToViewModel(response.data);
    },
    // Actualización optimista con rollback
    onMutate: async (newText: string) => {
      const messagesKey = conversationKeys.messages(conversationId);
      await queryClient.cancelQueries({ queryKey: messagesKey });

      const previousMessages = queryClient.getQueryData<InfiniteData<MessagesPage>>(messagesKey);

      const optimisticMsg: MessageViewModel = {
        id: `optimistic-${Date.now()}`,
        conversationId,
        sender: 'agent',
        senderName: 'Tú',
        text: newText,
        createdAt: new Date(),
        status: 'sending',
      };

      queryClient.setQueryData<InfiniteData<MessagesPage>>(messagesKey, (old) => {
        if (!old) {
          return {
            pageParams: [null],
            pages: [{ items: [optimisticMsg], nextCursor: null }],
          };
        }

        const pages = old.pages.map((page, index) => {
          if (index === 0) {
            return {
              ...page,
              items: [...page.items, optimisticMsg],
            };
          }
          return page;
        });

        return { ...old, pages };
      });

      return { previousMessages };
    },
    onError: (_err, _newText, context) => {
      if (context?.previousMessages) {
        queryClient.setQueryData(conversationKeys.messages(conversationId), context.previousMessages);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: conversationKeys.messages(conversationId) });
      queryClient.invalidateQueries({ queryKey: conversationKeys.lists() });
    },
  });
};

export const useTakeConversation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.POST('/conversations/{id}/take', {
        params: { path: { id } },
      });

      if (response.error || !response.data) {
        throw new Error('Error al asignar conversación');
      }

      return response.data;
    },
    onMutate: async (id: string) => {
      const detailKey = conversationKeys.detail(id);
      await queryClient.cancelQueries({ queryKey: detailKey });

      const previousDetail = queryClient.getQueryData<ConversationViewModel>(detailKey);

      queryClient.setQueryData<ConversationViewModel | undefined>(detailKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          assigneeName: 'Tú',
          status: 'open',
        };
      });

      return { previousDetail, id };
    },
    onError: (_err, _id, context) => {
      if (context?.previousDetail) {
        queryClient.setQueryData(conversationKeys.detail(context.id), context.previousDetail);
      }
    },
    onSettled: (_data, _error, id) => {
      queryClient.invalidateQueries({ queryKey: conversationKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: conversationKeys.lists() });
    },
  });
};

export const useReleaseConversation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.POST('/conversations/{id}/release', {
        params: { path: { id } },
      });

      if (response.error || !response.data) {
        throw new Error('Error al liberar conversación');
      }

      return response.data;
    },
    onMutate: async (id: string) => {
      const detailKey = conversationKeys.detail(id);
      await queryClient.cancelQueries({ queryKey: detailKey });

      const previousDetail = queryClient.getQueryData<ConversationViewModel>(detailKey);

      queryClient.setQueryData<ConversationViewModel | undefined>(detailKey, (old) => {
        if (!old) return old;
        const copy = { ...old };
        delete copy.assigneeId;
        delete copy.assigneeName;
        return copy;
      });

      return { previousDetail, id };
    },
    onError: (_err, _id, context) => {
      if (context?.previousDetail) {
        queryClient.setQueryData(conversationKeys.detail(context.id), context.previousDetail);
      }
    },
    onSettled: (_data, _error, id) => {
      queryClient.invalidateQueries({ queryKey: conversationKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: conversationKeys.lists() });
    },
  });
};

export const useCloseConversation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.POST('/conversations/{id}/close', {
        params: { path: { id } },
      });

      if (response.error || !response.data) {
        throw new Error('Error al cerrar conversación');
      }

      return response.data;
    },
    onSettled: (_data, _error, id) => {
      queryClient.invalidateQueries({ queryKey: conversationKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: conversationKeys.lists() });
    },
  });
};
