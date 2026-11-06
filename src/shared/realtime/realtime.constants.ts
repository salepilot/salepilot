/** Eventos del canal en tiempo real. */
export const REALTIME_EVENTS = {
  message: 'conversation:message',
  orderCreated: 'order:created',
  orderStatusChanged: 'order:status_changed',
  bookingCreated: 'booking:created',
  bookingUpdated: 'booking:updated',
  waitlistUpdated: 'waitlist:updated',
} as const;

/** Raíces de las claves de caché que cada evento deja desactualizadas. */
export const REALTIME_QUERY_ROOTS = {
  conversations: ['conversations'],
  orders: ['orders'],
  bookings: ['bookings'],
  waitlist: ['bookings-waitlist'],
  dashboard: ['dashboard'],
} as const;

/** Parámetros de la conexión de eventos (SSE). */
export const SSE_PARAMS = { token: 'token', lastEventId: 'lastEventId' } as const;
export const DEFAULT_EVENT = 'message';
