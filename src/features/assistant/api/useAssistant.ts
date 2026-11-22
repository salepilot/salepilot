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
        body: { conversationId, text: data.text, ...(data.context ? { context: data.context } : {}) },
      }),
  });
}

export function useAssistantHandoff(conversationId: string) {
  return useMutation({
    mutationFn: (data: { message?: string }) =>
      apiClient.POST('/store/assistant/handoff', {
        body: { conversationId, reason: data.message ?? null },
      }),
  });
}
