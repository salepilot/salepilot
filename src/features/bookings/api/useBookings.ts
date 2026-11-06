import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { commerceKeys } from '@/shared/commerce/queryKeys';
import { BOOKINGS_PAGE_SIZE, EMPTY_BOOKING_ERROR, type Booking, type BookingSlot } from './bookings.constants';
import { agendaKeys, bookingKeys, type BookingListFilters } from './queryKeys';

interface BookingsPage {
  items: Booking[];
  nextCursor: string | null;
}

const required = <T>(data: T | undefined): T => {
  if (data === undefined) throw new Error(EMPTY_BOOKING_ERROR);
  return data;
};

export const useBookingsList = (filters: BookingListFilters) =>
  useInfiniteQuery<BookingsPage, Error>({
    queryKey: bookingKeys.list(filters),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const { data } = await apiClient.GET('/bookings', {
        params: {
          query: {
            ...(filters.status ? { status: [filters.status] } : {}),
            ...(filters.from ? { from: filters.from } : {}),
            ...(filters.to ? { to: filters.to } : {}),
            ...(filters.q ? { q: filters.q } : {}),
            ...(filters.contactId ? { contactId: filters.contactId } : {}),
            ...(filters.professionalId ? { professionalId: filters.professionalId } : {}),
            ...(filters.sort ? { sort: filters.sort } : {}),
            ...(typeof pageParam === 'string' ? { cursor: pageParam } : {}),
            limit: BOOKINGS_PAGE_SIZE,
          },
        },
      });
      const page = required(data);
      return { items: page.items, nextCursor: page.nextCursor ?? null };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
    staleTime: 30_000,
  });

export const useBooking = (id: string | undefined) =>
  useQuery<Booking, Error>({
    queryKey: bookingKeys.detail(id ?? ''),
    enabled: Boolean(id),
    queryFn: async () => {
      const { data } = await apiClient.GET('/bookings/{id}', { params: { path: { id: id ?? '' } } });
      return required(data);
    },
    staleTime: 30_000,
  });

/**
 * Tras cualquier cambio se actualiza el detalle y se vuelven a pedir las listas. También se refresca la lista de
 * espera: cancelar o mover una reserva libera cupo y el servidor puede ofrecérselo a la siguiente persona.
 */
const useAfterChange = () => {
  const client = useQueryClient();
  return async (booking?: Booking): Promise<void> => {
    if (booking) client.setQueryData(bookingKeys.detail(booking.id), booking);
    await Promise.all([
      client.invalidateQueries({ queryKey: bookingKeys.all, refetchType: 'active' }),
      client.invalidateQueries({ queryKey: agendaKeys.waitlistAll, refetchType: 'active' }),
      client.invalidateQueries({ queryKey: commerceKeys.storeBookingAvailabilityAll }),
    ]);
  };
};

export const useUpdateBookingStatus = (id: string) => {
  const after = useAfterChange();
  return useMutation({
    mutationFn: async (input: { status: 'confirmed' | 'cancelled' | 'completed' | 'no_show'; reason?: string | null }) => {
      const { data } = await apiClient.PUT('/bookings/{id}/status', { params: { path: { id } }, body: input });
      return required(data);
    },
    onSuccess: (booking) => after(booking),
  });
};

export const useRescheduleBooking = (id: string) => {
  const after = useAfterChange();
  return useMutation({
    mutationFn: async (input: { startsAt: string; professionalId: string | null }) => {
      const { data } = await apiClient.POST('/bookings/{id}/reschedule', { params: { path: { id } }, body: input });
      return required(data);
    },
    onSuccess: (booking) => after(booking),
  });
};

export const useCancelBookingSeries = (seriesId: string) => {
  const after = useAfterChange();
  return useMutation({
    mutationFn: async (input: { fromBookingId: string; reason: string }) => {
      const { data } = await apiClient.POST('/bookings/series/{seriesId}/cancel', { params: { path: { seriesId } }, body: input });
      return required(data);
    },
    onSuccess: () => after(),
  });
};

export interface PanelAvailabilityParams {
  productId: string;
  from: string;
  to: string;
  participants: number;
  professionalId: string | null;
  excludeBookingId: string | null;
}

/** Horarios que ofrece la agenda (sin antelación mínima y sin contar la reserva que se reprograma). */
export const usePanelAvailability = (params: PanelAvailabilityParams) =>
  useQuery<BookingSlot[], Error>({
    queryKey: bookingKeys.availability(params.productId, params.from, params.to, params.participants, params.professionalId, params.excludeBookingId),
    enabled: params.productId !== '',
    queryFn: async () => {
      const { data } = await apiClient.GET('/bookings/availability', {
        params: {
          query: {
            productId: params.productId,
            from: params.from,
            to: params.to,
            participants: params.participants,
            includeFull: false,
            ...(params.professionalId ? { professionalId: params.professionalId } : {}),
            ...(params.excludeBookingId ? { excludeBookingId: params.excludeBookingId } : {}),
          },
        },
      });
      return required(data).slots;
    },
  });
