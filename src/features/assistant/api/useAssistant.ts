import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/shared/api/client';
import { useIdempotencyKey } from '@/features/storefront/hooks/useIdempotencyKey';

export function useAssistantMessages(conversationId: string | null) {
  return useMutation({
    mutationFn: (data: { text: string, context?: { productId?: string, cartId?: string } }) => 
      apiClient.POST('/store/assistant/messages', {
        body: {
          conversationId,
          ...data
        } as any // Temporary fix for type mismatch
      }),
  });
}

export function useAssistantHandoff(conversationId: string) {
  return useMutation({
    mutationFn: (data: { reason?: string; message?: string }) => 
      apiClient.POST('/store/assistant/handoff', {
        body: {
          conversationId,
          reason: data.reason || data.message || '',
        },
      }),
  });
}
