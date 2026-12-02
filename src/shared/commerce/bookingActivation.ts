import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '../api';

export type BookingActivation = components['schemas']['BookingActivation'];

export const BOOKING_ACTIVATION_KEY = ['bookings-activation'] as const;

/** Mensaje técnico cuando la API responde sin cuerpo (no se muestra a la gente). */
const EMPTY_ACTIVATION_ERROR = 'empty_booking_activation';

const required = <T>(data: T | undefined): T => {
  if (data === undefined) throw new Error(EMPTY_ACTIVATION_ERROR);
  return data;
};

/**
 * Si el negocio vende servicios con cita (la agenda aplica). Lo decide el servidor: el panel solo lo refleja para
 * mostrar u ocultar la agenda; ocultarla en la interfaz es experiencia, no seguridad.
 */
export const useBookingActivation = () =>
  useQuery<BookingActivation, Error>({
    queryKey: BOOKING_ACTIVATION_KEY,
    queryFn: async () => {
      const { data } = await apiClient.GET('/bookings/activation');
      return required(data);
    },
    staleTime: 60_000,
  });

/** `undefined` mientras se consulta o si falla: la interfaz no ofrece la agenda hasta saberlo. */
export const useSellsServices = (): boolean | undefined => useBookingActivation().data?.sellsServices;

export const useSaveBookingActivation = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (sellsServices: boolean) => {
      const { data } = await apiClient.PUT('/bookings/activation', { body: { sellsServices } });
      return required(data);
    },
    onSuccess: async (activation) => {
      client.setQueryData(BOOKING_ACTIVATION_KEY, activation);
      // La agenda entera depende de este valor: lo ya cargado de ella deja de valer.
      await client.invalidateQueries({
        predicate: (query) => typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('bookings') && query.queryKey[0] !== BOOKING_ACTIVATION_KEY[0],
      });
    },
  });
};
