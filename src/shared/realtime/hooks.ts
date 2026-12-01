import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiEvents } from '@/shared/api/events';
import { useRealtime } from './RealtimeContext';
import { REALTIME_EVENTS, REALTIME_QUERY_ROOTS } from './realtime.constants';

type Root = keyof typeof REALTIME_QUERY_ROOTS;

/** Qué deja desactualizado cada evento. El aviso de sistema del chat llega además como `message.created`. */
const AFFECTED: ReadonlyArray<readonly [string, readonly Root[]]> = [
  [REALTIME_EVENTS.message, ['conversations']],
  [REALTIME_EVENTS.conversationUpdated, ['conversations']],
  [REALTIME_EVENTS.handoffRequested, ['conversations', 'dashboard']],
  [REALTIME_EVENTS.orderCreated, ['orders', 'dashboard']],
  [REALTIME_EVENTS.orderStatusChanged, ['orders', 'conversations', 'dashboard']],
  [REALTIME_EVENTS.paymentConfirmed, ['orders', 'conversations', 'dashboard']],
  [REALTIME_EVENTS.bookingCreated, ['bookings', 'waitlist', 'dashboard']],
  [REALTIME_EVENTS.bookingUpdated, ['bookings', 'waitlist', 'dashboard']],
  [REALTIME_EVENTS.waitlistUpdated, ['waitlist', 'bookings']],
];

const subscriptionEventSchema = z.object({ state: z.string() }).partial();

/**
 * Cuando llega un evento del servidor se refrescan las consultas afectadas (el servidor es la fuente de verdad).
 * Se monta una sola vez, en los proveedores de la aplicación.
 */
export const useRealtimeSync = () => {
  const { client } = useRealtime();
  const queryClient = useQueryClient();

  useEffect(() => {
    const refresh = (roots: readonly Root[]) => {
      roots.forEach((root) => void queryClient.invalidateQueries({ queryKey: REALTIME_QUERY_ROOTS[root] }));
    };

    const unsubscribes = AFFECTED.map(([event, roots]) => client.subscribe(event, () => refresh(roots)));
    unsubscribes.push(
      client.subscribe(REALTIME_EVENTS.subscriptionUpdated, (message) => {
        const parsed = subscriptionEventSchema.safeParse(message.data);
        apiEvents.emit('subscription_updated', { state: (parsed.success && parsed.data.state) || '' });
      }),
    );

    // Al volver a conectar pudo perderse algo que la reanudación no cubre (corte, pestaña oculta, reinicio del
    // servidor): se relee todo. La primera conexión no lo necesita.
    let hasConnected = client.status === 'connected';
    unsubscribes.push(
      client.onStatusChange((status) => {
        if (status !== 'connected') return;
        if (hasConnected) refresh(['conversations', 'orders', 'bookings', 'waitlist', 'dashboard']);
        hasConnected = true;
      }),
    );

    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, [client, queryClient]);
};
