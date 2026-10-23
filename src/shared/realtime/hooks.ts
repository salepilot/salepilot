import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRealtime } from './RealtimeContext';

export const useRealtimeSync = () => {
  const { client } = useRealtime();
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubMessage = client.subscribe('conversation:message', (msg) => {
      const data = msg.data as { conversationId?: string; [key: string]: unknown };
      if (data && data.conversationId) {
        // Update messages query cache
        queryClient.setQueryData(['messages', data.conversationId], (oldData: unknown) => {
          if (!oldData || typeof oldData !== 'object') return oldData;
          const typedOld = oldData as { items?: unknown[] };
          if (Array.isArray(typedOld.items)) {
            // Check existence for idempotency
            const exists = typedOld.items.some((item: any) => item.id === data.id);
            if (exists) return oldData;
            return {
              ...typedOld,
              items: [...typedOld.items, data],
            };
          }
          return oldData;
        });

        // Invalidate conversation list to update last message preview and unread count
        queryClient.invalidateQueries({ queryKey: ['conversations'] });
      }
    });

    const unsubOrder = client.subscribe('order:created', () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['metrics'] });
    });

    return () => {
      unsubMessage();
      unsubOrder();
    };
  }, [client, queryClient]);
};
