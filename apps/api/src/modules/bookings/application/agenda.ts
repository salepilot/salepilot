import { AppError } from '../../../shared/errors.js';
import type { Agenda, Hold } from '../domain/availability.js';
import { DEFAULT_AGENDA } from '../domain/rules.js';
import { DAY_MS } from '../domain/time.js';
import type { AgendaSettings, ServiceConfig } from '../domain/types.js';
import type { BookingDeps } from './ports.js';

export const settingsOf = async (deps: BookingDeps, tenantId: string): Promise<AgendaSettings> =>
  (await deps.store.getSettings(tenantId)) ?? DEFAULT_AGENDA;

export interface AgendaWindow {
  from: Date;
  to: Date;
  /** Reserva que se está reprogramando: su cupo actual cuenta como libre. */
  excludeBookingId?: string | undefined;
  /** Oferta que se está aceptando: el cupo que retiene es suyo. */
  excludeWaitlistId?: string | undefined;
}

/** Todo lo que el motor necesita para calcular los horarios de un servicio en una ventana. */
export const loadAgenda = async (
  deps: BookingDeps,
  tenantId: string,
  productId: string,
  service: ServiceConfig,
  window: AgendaWindow,
): Promise<Agenda> => {
  const now = deps.clock.now();
  const [settings, professionals, bookings, waitlist] = await Promise.all([
    settingsOf(deps, tenantId),
    deps.store.listProfessionals(tenantId),
    // Un día de holgura a cada lado cubre las citas que empiezan fuera de la ventana y se solapan con ella.
    deps.store.openBookings(tenantId, new Date(window.from.getTime() - DAY_MS), new Date(window.to.getTime() + DAY_MS)),
    deps.store.activeWaitlist(tenantId),
  ]);
  const booked: Hold[] = bookings
    .filter((item) => item.id !== window.excludeBookingId)
    .map((item) => ({
      productId: item.productId,
      startMs: item.startsAt.getTime(),
      endMs: item.blockedUntil.getTime(),
      participants: item.participants,
      professionalId: item.professionalId,
    }));
  const offered: Hold[] = waitlist
    .filter((item) => item.id !== window.excludeWaitlistId && item.status === 'offered' && item.offerExpiresAt !== null && item.offerExpiresAt > now)
    .map((item) => ({
      productId: item.productId,
      startMs: item.startsAt.getTime(),
      endMs: item.blockedUntil.getTime(),
      participants: item.participants,
      professionalId: item.professionalId,
    }));
  return { settings, productId, service, professionals, holds: [...booked, ...offered] };
};

export const dayWindow = (at: Date): { from: Date; to: Date } => ({ from: at, to: at });

export const bookingProblem = {
  notBookable: (): AppError => new AppError(422, 'service_not_bookable', 'Este servicio no se puede reservar.'),
  slotUnavailable: (): AppError => new AppError(409, 'slot_unavailable', 'Ese horario ya no está disponible. Elige otro.'),
  seriesUnavailable: (unavailable: readonly string[]): AppError =>
    new AppError(409, 'series_slot_unavailable', 'Alguna de las citas ya no tiene cupo.', { unavailable }),
  outsideWindow: (message: string): AppError => new AppError(422, 'outside_booking_window', message),
  recurrenceNotAllowed: (): AppError => new AppError(422, 'recurrence_not_allowed', 'Este servicio no admite reservas recurrentes.'),
  recurrenceNeedsOnSite: (): AppError =>
    new AppError(422, 'recurrence_requires_on_site_payment', 'Las reservas recurrentes solo se admiten con pago en el lugar.'),
  recurrenceOutsideHorizon: (): AppError =>
    new AppError(422, 'recurrence_outside_horizon', 'Alguna de las citas queda fuera de la ventana de reserva.'),
  rangeTooLarge: (days: number): AppError => new AppError(422, 'range_too_large', `El rango máximo es de ${days} días.`),
  outsideNewHours: (bookingIds: readonly string[]): AppError =>
    new AppError(409, 'bookings_outside_new_hours', 'Hay reservas que quedan fuera del nuevo horario. Reprográmalas o cancélalas primero.', { bookingIds }),
  invalidTransition: (message: string): AppError => new AppError(409, 'invalid_transition', message),
  waitlistDisabled: (): AppError => new AppError(422, 'waitlist_disabled', 'La lista de espera no está activa.'),
  slotAvailable: (): AppError => new AppError(409, 'slot_available', 'Ese horario tiene cupo: reserva directamente.'),
  offerExpired: (): AppError => new AppError(409, 'offer_expired', 'La oferta ya venció.'),
  cancelWindowClosed: (cancelDeadline: string): AppError =>
    new AppError(409, 'cancellation_window_closed', 'Ya pasó el plazo para cancelar por la tienda. Escríbele al negocio.', { cancelDeadline }),
  rescheduleWindowClosed: (rescheduleDeadline: string): AppError =>
    new AppError(409, 'reschedule_window_closed', 'Ya pasó el plazo para reprogramar por la tienda.', { rescheduleDeadline }),
  rescheduleLimit: (): AppError => new AppError(409, 'reschedule_limit_reached', 'Ya usaste las reprogramaciones disponibles.'),
  onlinePaymentUnavailable: (): AppError =>
    new AppError(422, 'payment_not_configured', 'El cobro en línea de reservas todavía no está disponible. Usa pago en el lugar o sin cobro.'),
  tooManyOpen: (): AppError =>
    new AppError(429, 'too_many_pending_bookings', 'Ya tienes varias reservas activas en este negocio. Escríbele antes de hacer otra.'),
  accessRequired: (): AppError => new AppError(401, 'access_required', 'Abre el enlace que te enviamos para consultar esta reserva.'),
  invalidAccessToken: (): AppError => new AppError(401, 'invalid_access_token', 'El enlace de acceso no es válido.'),
};
