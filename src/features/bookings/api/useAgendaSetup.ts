import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { commerceKeys } from '@/shared/commerce/queryKeys';
import { EMPTY_BOOKING_ERROR } from './bookings.constants';
import { agendaKeys, bookingKeys } from './queryKeys';

type Schemas = components['schemas'];
export type BookingSettings = Schemas['BookingSettings'];
export type BookingSettingsUpdate = Schemas['BookingSettingsUpdate'];
export type ProfessionalUpdate = Schemas['BookingProfessionalUpdate'];
export type ServiceUpdate = Schemas['BookableServiceUpdate'];
export type BookableServiceRow = Schemas['BookableService'];
export type StorePaymentSettings = Schemas['StorePaymentSettings'];

const SERVICES_LIMIT = 100;

const required = <T>(data: T | undefined): T => {
  if (data === undefined) throw new Error(EMPTY_BOOKING_ERROR);
  return data;
};

export const useBookingSettings = () =>
  useQuery<BookingSettings, Error>({
    queryKey: agendaKeys.settings,
    queryFn: async () => {
      const { data } = await apiClient.GET('/bookings/settings');
      return required(data);
    },
    staleTime: 60_000,
  });

export const useSaveBookingSettings = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: BookingSettingsUpdate) => {
      const { data } = await apiClient.PUT('/bookings/settings', { body });
      return required(data);
    },
    // La respuesta ya trae el estado vigente (con la versión nueva); la disponibilidad pública cambia con ella.
    onSuccess: async (settings) => {
      client.setQueryData(agendaKeys.settings, settings);
      await Promise.all([
        client.invalidateQueries({ queryKey: bookingKeys.availabilityRoot }),
        client.invalidateQueries({ queryKey: commerceKeys.storeBookingAvailabilityAll }),
      ]);
    },
  });
};

/** Todos los productos activos del catálogo con su configuración de reserva (activa o no). */
export const useAllServices = () =>
  useQuery<BookableServiceRow[], Error>({
    queryKey: agendaKeys.services(false),
    queryFn: async () => {
      const { data } = await apiClient.GET('/bookings/services', { params: { query: { limit: SERVICES_LIMIT } } });
      return required(data).items;
    },
    staleTime: 30_000,
  });

/** Estado de pagos de la tienda: solo con una pasarela conectada se puede cobrar en línea o pedir depósito. */
export const useStorePaymentStatus = () =>
  useQuery<StorePaymentSettings, Error>({
    queryKey: agendaKeys.storePayments,
    queryFn: async () => {
      const { data } = await apiClient.GET('/store-settings/payments');
      return required(data);
    },
    staleTime: 60_000,
  });

export const useSaveService = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ productId, body }: { productId: string; body: ServiceUpdate }) => {
      const { data } = await apiClient.PUT('/bookings/services/{productId}', { params: { path: { productId } }, body });
      return required(data);
    },
    onSuccess: async () => {
      // Duración, cupo y profesionales cambian los horarios que ofrece la agenda y la tienda.
      await Promise.all([
        client.invalidateQueries({ queryKey: agendaKeys.servicesAll }),
        client.invalidateQueries({ queryKey: bookingKeys.availabilityRoot }),
        client.invalidateQueries({ queryKey: commerceKeys.storeBookingAvailabilityAll }),
      ]);
    },
  });
};

export const useSaveProfessional = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string | null; body: ProfessionalUpdate }) => {
      const { data } =
        id === null
          ? await apiClient.POST('/bookings/professionals', { body })
          : await apiClient.PUT('/bookings/professionals/{id}', { params: { path: { id } }, body });
      return required(data);
    },
    onSuccess: async () => {
      // Horario, ausencias y estado activo cambian la disponibilidad de todos sus servicios.
      await Promise.all([
        client.invalidateQueries({ queryKey: agendaKeys.professionals }),
        client.invalidateQueries({ queryKey: bookingKeys.availabilityRoot }),
        client.invalidateQueries({ queryKey: commerceKeys.storeBookingAvailabilityAll }),
      ]);
    },
  });
};
