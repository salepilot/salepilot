import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRealtime } from './RealtimeContext';
import { REALTIME_EVENTS, REALTIME_QUERY_ROOTS } from './realtime.constants';

/** Cuando llega un evento del servidor se refrescan las consultas afectadas (el servidor es la fuente de verdad). */
export const useRealtimeSync = () => {
  const { client } = useRealtime();
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubMessage = client.subscribe(REALTIME_EVENTS.message, () => {
      void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS.conversations });
    });

    const unsubOrder = client.subscribe(REALTIME_EVENTS.orderCreated, () => {
      void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS.orders });
      void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS.dashboard });
    });

    return () => {
      unsubMessage();
      unsubOrder();
    };
  }, [client, queryClient]);
};
