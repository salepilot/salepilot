import type { BookingStatus } from './bookings.constants';

export interface BookingListFilters {
  status?: BookingStatus | undefined;
  from?: string | undefined;
  to?: string | undefined;
  q?: string | undefined;
  contactId?: string | undefined;
}

export const bookingKeys = {
  all: ['bookings'] as const,
  list: (filters: BookingListFilters) => ['bookings', 'list', filters] as const,
  detail: (id: string) => ['bookings', 'detail', id] as const,
  availability: (productId: string, from: string, to: string, participants: number, professionalId: string | null, excludeBookingId: string | null) =>
    ['bookings', 'availability', productId, from, to, participants, professionalId, excludeBookingId] as const,
};
