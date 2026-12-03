import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { commerceKeys } from '@/shared/commerce/queryKeys';
import { BOOKINGS_PAGE_SIZE, EMPTY_BOOKING_ERROR, type Booking, type BookingStatus } from './bookings.constants';
import { agendaKeys, bookingKeys } from './queryKeys';

type Schemas = components['schemas'];
export type BookableService = Schemas['BookableService'];
export type BookingProfessional = Schemas['BookingProfessional'];
export type WaitlistEntry = Schemas['WaitlistEntry'];
export type WaitlistStatus = Schemas['WaitlistStatus'];
export type BookingCreate = Schemas['BookingCreate'];

/** Reservas que caben en la vista de calendario de una semana. */
export const CALENDAR_PAGE_SIZE = 100;

const required = <T>(data: T | undefined): T => {
  if (data === undefined) throw new Error(EMPTY_BOOKING_ERROR);
  return data;
};

/** Reservas de un rango de fechas (la semana del calendario), de la más próxima a la más lejana. */
export const useBookingsRange = (
  from: string,
  to: string,
  professionalId: string | null = null,
  status?: BookingStatus,
  q?: string,
) =>
  useQuery<{ items: Booking[]; hasMore: boolean }, Error>({
    queryKey: agendaKeys.range(from, to, professionalId, status, q),
    queryFn: async () => {
      const { data } = await apiClient.GET('/bookings', {
        params: {
          query: {
            from,
            to,
            sort: 'startsAt_asc',
            limit: CALENDAR_PAGE_SIZE,
            ...(professionalId ? { professionalId } : {}),
            ...(status ? { status: [status] } : {}),
            ...(q ? { q } : {}),
          },
        },
      });
      const page = required(data);
      return { items: page.items, hasMore: Boolean(page.nextCursor) };
    },
    staleTime: 30_000,
  });

/** Servicios del catálogo con la reserva activa: los únicos que se pueden agendar. */
export const useEnabledServices = () =>
  useQuery<BookableService[], Error>({
    queryKey: agendaKeys.services(true),
    queryFn: async () => {
      const { data } = await apiClient.GET('/bookings/services', { params: { query: { isEnabled: true, limit: 100 } } });
      return required(data).items;
    },
    staleTime: 60_000,
  });

export const useProfessionals = () =>
  useQuery<BookingProfessional[], Error>({
    queryKey: agendaKeys.professionals,
    queryFn: async () => {
      const { data } = await apiClient.GET('/bookings/professionals', { params: { query: {} } });
      return required(data).items;
    },
    staleTime: 60_000,
  });

/** Crear una reserva a mano: la clave de idempotencia evita duplicarla si se reintenta. */
export const useCreateBookingFromPanel = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ body, idempotencyKey }: { body: BookingCreate; idempotencyKey: string }) => {
      const { data } = await apiClient.POST('/bookings', { params: { header: { 'Idempotency-Key': idempotencyKey } }, body });
      return required(data);
    },
    onSuccess: async (booking) => {
      client.setQueryData(bookingKeys.detail(booking.id), booking);
      await Promise.all([
        client.invalidateQueries({ queryKey: bookingKeys.all, refetchType: 'active' }),
        client.invalidateQueries({ queryKey: commerceKeys.storeBookingAvailabilityAll }),
      ]);
    },
  });
};

export const useWaitlistList = (status: WaitlistStatus | undefined) =>
  useInfiniteQuery<{ items: WaitlistEntry[]; nextCursor: string | null }, Error>({
    queryKey: agendaKeys.waitlist(status ?? null),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const { data } = await apiClient.GET('/bookings/waitlist', {
        params: { query: { ...(status ? { status: [status] } : {}), ...(typeof pageParam === 'string' ? { cursor: pageParam } : {}), limit: BOOKINGS_PAGE_SIZE } },
      });
      const page = required(data);
      return { items: page.items, nextCursor: page.nextCursor ?? null };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
    staleTime: 15_000,
  });

export const useRemoveFromWaitlist = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.PUT('/bookings/waitlist/{id}/status', { params: { path: { id } }, body: { status: 'cancelled' } });
      return required(data);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: agendaKeys.waitlistAll }),
  });
};
