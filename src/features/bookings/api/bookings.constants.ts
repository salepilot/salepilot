import type { components, paths } from '@/shared/api';

type Schemas = components['schemas'];

export type BookingStatus = Schemas['BookingStatus'];
export type Booking = Schemas['Booking'];
export type BookingSlot = Schemas['StoreSlot'];
export type BookingSort = NonNullable<NonNullable<paths['/bookings']['get']['parameters']['query']>['sort']>;

/** Mensaje técnico cuando la API responde sin cuerpo (no se muestra a la gente). */
export const EMPTY_BOOKING_ERROR = 'empty_booking';

export const BOOKINGS_PAGE_SIZE = 20;

/** Función del plan que habilita la agenda. */
export const BOOKING_FEATURE = 'bookings' as const;

/** Roles que pueden operar la agenda (crear, mover, cancelar y retirar de la lista de espera). */
export const BOOKING_WRITE_ROLES: readonly string[] = ['owner', 'admin', 'agent'];

/** Parámetros de la dirección de la lista (identificadores, no texto visible). */
export const BOOKING_PARAMS = {
  status: 'status',
  from: 'from',
  to: 'to',
  query: 'q',
  contactId: 'contactId',
  professionalId: 'professionalId',
  cursor: 'cursor',
} as const;

/** Parámetros de la dirección de la alta: día y hora preseleccionados desde un hueco del calendario. */
export const BOOKING_NEW_PARAMS = { day: 'day', hour: 'hour' } as const;

export const BOOKING_SORT_PARAM = 'sort';
export const BOOKING_SORTS: readonly BookingSort[] = ['startsAt_asc', 'startsAt_desc'];

/** La agenda abre en «Próximas» (desde hoy) por defecto; «Todas» muestra también el historial. */
export const BOOKING_SCOPE_PARAM = 'scope';
export const BOOKING_SCOPES = { upcoming: 'upcoming', all: 'all' } as const;
export type BookingScope = (typeof BOOKING_SCOPES)[keyof typeof BOOKING_SCOPES];

/** Estados en el orden en que se ofrecen en el filtro. */
export const BOOKING_STATUSES: readonly BookingStatus[] = [
  'pending_confirmation',
  'pending_payment',
  'confirmed',
  'completed',
  'no_show',
  'cancelled',
  'expired',
];

/** Reservas que todavía ocupan cupo y se pueden mover o cancelar. */
export const OPEN_BOOKING_STATUSES: readonly BookingStatus[] = ['pending_payment', 'pending_confirmation', 'confirmed'];

/** Días que abarca la consulta de horarios al reprogramar. */
export const RESCHEDULE_WEEK_DAYS = 7;
