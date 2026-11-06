import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@/shared/api';
import { bookingKeys } from './queryKeys';

type Schemas = components['schemas'];
export type StoreSlot = Schemas['StoreSlot'];
export type StoreQuote = Schemas['StoreQuote'];
export type StoreBooking = Schemas['StoreBooking'];
export type StoreBookingCreate = Schemas['StoreBookingCreate'];
export type StoreBookingCreated = Schemas['StoreBookingCreated'];
export type StoreWaitlistEntry = Schemas['StoreWaitlistEntry'];
export type StoreWaitlistJoin = Schemas['StoreWaitlistJoin'];

const POLL_PENDING_PAYMENT_MS = 2000;
const NO_DATA = 'empty_booking_response';

const required = <T>(data: T | undefined): T => {
  if (data === undefined) throw new Error(NO_DATA);
  return data;
};

export interface AvailabilityParams {
  slug: string;
  from: string;
  to: string;
  participants: number;
  professionalId: string | null;
}

/** Horarios con cupo (y los llenos, para ofrecer la lista de espera). Los calcula el servidor. */
export const useServiceAvailability = ({ slug, from, to, participants, professionalId }: AvailabilityParams) =>
  useQuery({
    queryKey: bookingKeys.availability(slug, from, to, participants, professionalId),
    queryFn: async () => {
      const { data } = await api.GET('/store/services/{slug}/availability', {
        params: { path: { slug }, query: { from, to, participants, includeFull: true, ...(professionalId ? { professionalId } : {}) } },
      });
      return required(data);
    },
  });

export const useServiceQuote = (slug: string, participants: number) =>
  useQuery({
    queryKey: bookingKeys.quote(slug, participants),
    queryFn: async () => {
      const { data } = await api.GET('/store/services/{slug}/quote', { params: { path: { slug }, query: { participants } } });
      return required(data);
    },
  });

/** Abre la sesión de consulta con el token del enlace o de la creación. */
export const useOpenBookingSession = () =>
  useMutation({
    mutationFn: async ({ id, token }: { id: string; token: string }) => {
      await api.POST('/store/bookings/{id}/access-sessions', { params: { path: { id } }, body: { bookingAccessToken: token } });
    },
  });

export const useCreateBooking = () =>
  useMutation({
    mutationFn: async ({ body, idempotencyKey }: { body: StoreBookingCreate; idempotencyKey: string }) => {
      const { data } = await api.POST('/store/bookings', { params: { header: { 'Idempotency-Key': idempotencyKey } }, body });
      return required(data);
    },
  });

/** La reserva; mientras espera el pago se vuelve a consultar sola hasta que el servidor la confirme o la venza. */
export const useStoreBooking = (id: string, enabled = true) =>
  useQuery({
    queryKey: bookingKeys.detail(id),
    enabled: enabled && id !== '',
    queryFn: async () => {
      const { data } = await api.GET('/store/bookings/{id}', { params: { path: { id } } });
      return required(data);
    },
    refetchInterval: (query) => (query.state.data?.status === 'pending_payment' ? POLL_PENDING_PAYMENT_MS : false),
  });

export const useCancelBooking = (id: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: { reason: string | null; scope: 'single' | 'this_and_future' }) => {
      const { data } = await api.POST('/store/bookings/{id}/cancel', { params: { path: { id } }, body: input });
      return required(data);
    },
    onSuccess: (data) => client.setQueryData(bookingKeys.detail(id), data),
  });
};

export const useRescheduleBooking = (id: string) => {
  const client = useQueryClient();
  return useMutation({
    // Sin `professionalId` el servidor conserva el profesional actual.
    mutationFn: async (input: { startsAt: string; professionalId?: string | null }) => {
      const { data } = await api.POST('/store/bookings/{id}/reschedule', { params: { path: { id } }, body: input });
      return required(data);
    },
    onSuccess: (data) => client.setQueryData(bookingKeys.detail(id), data),
  });
};

/* ---------- Lista de espera ---------- */

export const useJoinWaitlist = () =>
  useMutation({
    mutationFn: async ({ slug, body, idempotencyKey }: { slug: string; body: StoreWaitlistJoin; idempotencyKey: string }) => {
      const { data } = await api.POST('/store/services/{slug}/waitlist', {
        params: { path: { slug }, header: { 'Idempotency-Key': idempotencyKey } },
        body,
      });
      return required(data);
    },
  });

export const useOpenWaitlistSession = () =>
  useMutation({
    mutationFn: async ({ id, token }: { id: string; token: string }) => {
      await api.POST('/store/waitlist/{id}/access-sessions', { params: { path: { id } }, body: { waitlistAccessToken: token } });
    },
  });

const WAITLIST_POLL_MS = 15_000;

export const useWaitlistEntry = (id: string, enabled = true) =>
  useQuery({
    queryKey: bookingKeys.waitlist(id),
    enabled: enabled && id !== '',
    queryFn: async () => {
      const { data } = await api.GET('/store/waitlist/{id}', { params: { path: { id } } });
      return required(data);
    },
    // Una oferta de cupo llega del servidor: mientras la persona espera, la página se refresca sola.
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'waiting' || status === 'offered' ? WAITLIST_POLL_MS : false;
    },
  });

export const useAcceptWaitlistOffer = (id: string) =>
  useMutation({
    mutationFn: async ({ idempotencyKey }: { idempotencyKey: string }) => {
      const { data } = await api.POST('/store/waitlist/{id}/accept', { params: { path: { id }, header: { 'Idempotency-Key': idempotencyKey } } });
      return required(data);
    },
  });

export const useCancelWaitlistEntry = (id: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.POST('/store/waitlist/{id}/cancel', { params: { path: { id } } });
      return required(data);
    },
    onSuccess: (data) => client.setQueryData(bookingKeys.waitlist(id), data),
  });
};
