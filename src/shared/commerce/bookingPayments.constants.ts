/**
 * El cobro en línea de reservas (`online` y `deposit`) todavía no existe en el servidor:
 * `PUT /bookings/services/{id}` responde 422 `payment_not_configured` al activarlo
 * (`ONLINE_BOOKING_PAYMENTS_AVAILABLE` del API). El panel y los mocks leen esta única constante;
 * al habilitar el cobro basta con cambiarla aquí y en el servidor.
 */
export const ONLINE_BOOKING_PAYMENTS_AVAILABLE = false;

export const ONLINE_BOOKING_PAYMENT_MODES: readonly string[] = ['online', 'deposit'];

export const isOnlineBookingPaymentMode = (mode: string): boolean => ONLINE_BOOKING_PAYMENT_MODES.includes(mode);
