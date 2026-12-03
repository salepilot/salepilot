import type { BookingSort, BookingStatus } from './bookings.constants';

export interface BookingListFilters {
  status?: BookingStatus | undefined;
  from?: string | undefined;
  to?: string | undefined;
  q?: string | undefined;
  contactId?: string | undefined;
  professionalId?: string | undefined;
  sort?: BookingSort | undefined;
}

export const bookingKeys = {
  all: ['bookings'] as const,
  list: (filters: BookingListFilters) => ['bookings', 'list', filters] as const,
  detail: (id: string) => ['bookings', 'detail', id] as const,
  availability: (productId: string, from: string, to: string, participants: number, professionalId: string | null, excludeBookingId: string | null) =>
    ['bookings', 'availability', productId, from, to, participants, professionalId, excludeBookingId] as const,
  /** Prefijo para invalidar toda la disponibilidad sin conocer cada combinación de filtros. */
  availabilityRoot: ['bookings', 'availability'] as const,
};

/** Claves de lo que rodea a la agenda (calendario, servicios, profesionales y lista de espera). */
export const agendaKeys = {
  settings: ['bookings-settings'] as const,
  range: (from: string, to: string, professionalId: string | null = null, status?: BookingStatus, q?: string) =>
    ['bookings', 'range', from, to, professionalId, status ?? null, q ?? null] as const,
  services: (enabledOnly: boolean) => ['bookings-services', enabledOnly] as const,
  /** Prefijo para invalidar servicios activos e inactivos. */
  servicesAll: ['bookings-services'] as const,
  professionals: ['bookings-professionals'] as const,
  waitlistAll: ['bookings-waitlist'] as const,
  waitlist: (status: string | null) => ['bookings-waitlist', status] as const,
  /** Estado de pagos de la tienda, necesario para ofrecer cobro en línea o depósito. */
  storePayments: ['store-settings', 'payments'] as const,
};
