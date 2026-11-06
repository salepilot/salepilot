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

    // El aviso de sistema del chat llega como mensaje; el pedido y su dashboard también cambian.
    const unsubStatus = client.subscribe(REALTIME_EVENTS.orderStatusChanged, () => {
      void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS.orders });
      void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS.conversations });
      void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS.dashboard });
    });

    // La agenda, el detalle y la lista de espera se refrescan sin recargar cuando otra persona o la tienda reserva.
    const refreshBookings = () => {
      void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS.bookings });
      void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS.waitlist });
      void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS.dashboard });
    };
    const unsubBookingCreated = client.subscribe(REALTIME_EVENTS.bookingCreated, refreshBookings);
    const unsubBookingUpdated = client.subscribe(REALTIME_EVENTS.bookingUpdated, refreshBookings);
    const unsubWaitlist = client.subscribe(REALTIME_EVENTS.waitlistUpdated, () => {
      void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS.waitlist });
      void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS.bookings });
    });

    return () => {
      unsubMessage();
      unsubOrder();
      unsubStatus();
      unsubBookingCreated();
      unsubBookingUpdated();
      unsubWaitlist();
    };
  }, [client, queryClient]);
};
