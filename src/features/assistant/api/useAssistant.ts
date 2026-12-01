import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/shared/api/client';

interface AssistantMessageInput {
  text: string;
  context?: { productId?: string | null; cartId?: string | null };
}

export function useAssistantMessages(conversationId: string | null) {
  return useMutation({
    mutationFn: (data: AssistantMessageInput) =>
      apiClient.POST('/store/assistant/messages', {
        body: { conversationId, text: data.text, context: data.context },
      }),
  });
}

/** Pide una persona del equipo. La conversación se indica al llamar, porque nace con el primer mensaje. */
export function useAssistantHandoff() {
  return useMutation({
    mutationFn: async (data: { conversationId: string; message?: string }) => {
      const { data: body } = await apiClient.POST('/store/assistant/handoff', {
        body: { conversationId: data.conversationId, reason: data.message ?? null },
      });
      return body;
    },
  });
}
