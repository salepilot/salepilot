/**
 * Eventos del canal en tiempo real, con los nombres del contrato (`GET /events` en `api/openapi.yaml`). Llegan como
 * eventos SSE con nombre; los datos solo traen identificadores y el detalle se pide por la API.
 */
export const REALTIME_EVENTS = {
  message: 'message.created',
  conversationUpdated: 'conversation.updated',
  handoffRequested: 'handoff.requested',
  orderCreated: 'order.created',
  orderStatusChanged: 'order.status_changed',
  paymentConfirmed: 'payment.confirmed',
  bookingCreated: 'booking.created',
  bookingUpdated: 'booking.updated',
  waitlistUpdated: 'waitlist.updated',
  subscriptionUpdated: 'subscription.updated',
} as const;

/** Raíces de las claves de caché que cada evento deja desactualizadas. */
export const REALTIME_QUERY_ROOTS = {
  conversations: ['conversations'],
  orders: ['orders'],
  bookings: ['bookings'],
  waitlist: ['bookings-waitlist'],
  dashboard: ['dashboard'],
} as const;

export const SSE_PATH = '/events';
/** Con esta cabecera el servidor reanuda desde el último evento recibido. */
export const SSE_LAST_EVENT_HEADER = 'Last-Event-ID';
