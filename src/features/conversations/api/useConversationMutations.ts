import { useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { conversationKeys, failedMessagesKey } from './queryKeys';
import { mapConversationDtoToViewModel, mapMessageDtoToViewModel, type ConversationViewModel, type MessageViewModel } from './mappers';
import type { MessagesPage } from './useConversations';
import { EMPTY_CONVERSATION_ERROR } from './conversations.constants';

type MessagesData = InfiniteData<MessagesPage, string | null>;
type ConversationAssignee = components['schemas']['TeamMember'];

export interface SendMessageInput {
  text: string;
  /** Id de un mensaje fallido que se reintenta: se reemplaza en lugar de duplicarse. */
  retryOf?: string | undefined;
}

const patchMessage = (data: MessagesData | undefined, id: string, patch: Partial<MessageViewModel>): MessagesData | undefined =>
  data && {
    ...data,
    pages: data.pages.map((page) => ({ ...page, items: page.items.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
  };

/** Los mensajes de un hilo que no se pudieron enviar (solo en memoria, hasta reintentarlos o cerrar sesión). */
export const useFailedMessages = (conversationId: string): MessageViewModel[] =>
  useQuery<MessageViewModel[]>({
    queryKey: failedMessagesKey(conversationId),
    queryFn: () => [],
    initialData: [],
    staleTime: Infinity,
    gcTime: Infinity,
  }).data;

/** Envía un mensaje manual. El mensaje aparece al instante; si falla queda marcado para reintentar. */
export const useSendMessage = (conversationId: string) => {
  const queryClient = useQueryClient();
  const messagesKey = conversationKeys.messages(conversationId);

  return useMutation<MessageViewModel, Error, SendMessageInput, { optimistic: MessageViewModel }>({
    mutationFn: async ({ text }) => {
      const { data } = await apiClient.POST('/conversations/{id}/messages', {
        params: { path: { id: conversationId } },
        body: { text },
      });
      if (!data) throw new Error(EMPTY_CONVERSATION_ERROR);
      return mapMessageDtoToViewModel(data);
    },
    onMutate: async ({ text, retryOf }) => {
      await queryClient.cancelQueries({ queryKey: messagesKey });
      const optimistic: MessageViewModel = {
        id: `optimistic-${Date.now()}`,
        conversationId,
        author: 'agent',
        type: 'text',
        text,
        mediaUrl: null,
        sources: [],
        confidence: null,
        status: 'sending',
        createdAt: new Date(),
      };

      if (retryOf) {
        queryClient.setQueryData<MessageViewModel[]>(failedMessagesKey(conversationId), (failed = []) => failed.filter((m) => m.id !== retryOf));
      }
      queryClient.setQueryData<MessagesData>(messagesKey, (old) => {
        if (!old) return { pageParams: [null], pages: [{ items: [optimistic], nextCursor: null }] };
        return {
          ...old,
          pages: old.pages.map((page, index) => {
            const items = retryOf ? page.items.filter((m) => m.id !== retryOf) : page.items;
            return index === 0 ? { ...page, items: [...items, optimistic] } : { ...page, items };
          }),
        };
      });
      return { optimistic };
    },
    onError: (_error, _input, context) => {
      if (!context) return;
      // El hilo sale del propio mensaje: la persona pudo cambiar de conversación mientras se enviaba.
      const { id, conversationId: threadId } = context.optimistic;
      queryClient.setQueryData<MessagesData>(conversationKeys.messages(threadId), (old) => patchMessage(old, id, { status: 'failed' }));
      queryClient.setQueryData<MessageViewModel[]>(failedMessagesKey(threadId), (failed = []) => [...failed, { ...context.optimistic, status: 'failed' }]);
    },
    onSettled: (_data, error) => {
      // Si falló se conserva el mensaje marcado; solo se refresca la bandeja.
      if (!error) void queryClient.invalidateQueries({ queryKey: messagesKey });
      void queryClient.invalidateQueries({ queryKey: conversationKeys.lists() });
    },
  });
};

type ConversationAction = 'take' | 'release' | 'close';

const ACTION_PATH = {
  take: '/conversations/{id}/take',
  release: '/conversations/{id}/release',
  close: '/conversations/{id}/close',
} as const;

/** Cambia la asignación o el estado en el servidor y actualiza el detalle con su respuesta. */
const useConversationAction = (action: ConversationAction) => {
  const queryClient = useQueryClient();

  return useMutation<ConversationViewModel, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.POST(ACTION_PATH[action], { params: { path: { id } } });
      if (!data) throw new Error(EMPTY_CONVERSATION_ERROR);
      return mapConversationDtoToViewModel(data);
    },
    onSuccess: (conversation) => {
      queryClient.setQueryData(conversationKeys.detail(conversation.id), conversation);
    },
    onSettled: (_data, _error, id) => {
      void queryClient.invalidateQueries({ queryKey: conversationKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: conversationKeys.lists() });
    },
  });
};

export const useTakeConversation = () => useConversationAction('take');
export const useReleaseConversation = () => useConversationAction('release');
export const useCloseConversation = () => useConversationAction('close');

export const useConversationAssignees = (enabled: boolean) =>
  useQuery<ConversationAssignee[], Error>({
    queryKey: conversationKeys.assignees(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/team/members');
      if (!data) throw new Error(EMPTY_CONVERSATION_ERROR);
      return data.items.filter((member) => member.role === 'owner' || member.role === 'admin' || member.role === 'agent');
    },
    enabled,
    staleTime: 5 * 60_000,
  });

export interface CallbackRequestInput {
  conversationId: string;
  preferredAt: string;
  notes: string;
}

/** Agenda la devolución de llamada de un traspaso diferido y refresca la conversación. */
export const useRequestCallback = () => {
  const queryClient = useQueryClient();

  return useMutation<components['schemas']['CallbackRequest'], Error, CallbackRequestInput>({
    mutationFn: async ({ conversationId, preferredAt, notes }) => {
      const { data } = await apiClient.POST('/callbacks', {
        body: { conversationId, preferredAt, notes },
      });
      if (!data) throw new Error(EMPTY_CONVERSATION_ERROR);
      return data;
    },
    onSuccess: (_callback, { conversationId }) => {
      void queryClient.invalidateQueries({ queryKey: conversationKeys.detail(conversationId) });
      void queryClient.invalidateQueries({ queryKey: conversationKeys.lists() });
    },
  });
};

export const useAssignConversation = () => {
  const queryClient = useQueryClient();

  return useMutation<ConversationViewModel, Error, { id: string; assigneeId: string | null }>({
    mutationFn: async ({ id, assigneeId }) => {
      const { data } = await apiClient.PATCH('/conversations/{id}/assignment', {
        params: { path: { id } },
        body: { assigneeId },
      });
      if (!data) throw new Error(EMPTY_CONVERSATION_ERROR);
      return mapConversationDtoToViewModel(data);
    },
    onSuccess: (conversation) => {
      queryClient.setQueryData(conversationKeys.detail(conversation.id), conversation);
    },
    onSettled: (_data, _error, { id }) => {
      void queryClient.invalidateQueries({ queryKey: conversationKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: conversationKeys.lists() });
    },
  });
};
