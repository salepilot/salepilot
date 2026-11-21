import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { orderKeys, paymentIncidentKeys } from './queryKeys';
import {
  ALL_INCIDENTS_KEY,
  INCIDENT_PAGE_SIZE,
  type PaymentIncident,
  type PaymentIncidentStatus,
  type RefundRequested,
} from './payments.constants';

const EMPTY_RESPONSE = 'La respuesta del servidor llegó vacía.';

export interface IncidentsPage {
  items: PaymentIncident[];
  nextCursor: string | null;
}

/** Incidentes de pago, los más recientes primero. Sin `status` se piden todos. */
export const usePaymentIncidentsList = (status: PaymentIncidentStatus | undefined) =>
  useInfiniteQuery<IncidentsPage, Error>({
    queryKey: paymentIncidentKeys.list(status ?? ALL_INCIDENTS_KEY),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const { data } = await apiClient.GET('/payments/incidents', {
        params: {
          query: {
            ...(status ? { status } : {}),
            ...(typeof pageParam === 'string' ? { cursor: pageParam } : {}),
            limit: INCIDENT_PAGE_SIZE,
          },
        },
      });
      if (!data) throw new Error(EMPTY_RESPONSE);
      return { items: data.items, nextCursor: data.nextCursor ?? null };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
    // Es dinero: se vuelve a leer al entrar, no se muestra un dato viejo como vigente.
    staleTime: 0,
    refetchOnMount: 'always',
  });

/** Lo que cambia con un incidente: su lista, los pedidos (la alerta del detalle) y sus reembolsos. */
const useRefreshAfterIncidentChange = () => {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: paymentIncidentKeys.all });
    void queryClient.invalidateQueries({ queryKey: orderKeys.all });
  };
};

/** Marca el incidente como resuelto (`POST /payments/incidents/{id}/resolve`). No devuelve dinero. */
export const useResolveIncident = () => {
  const refresh = useRefreshAfterIncidentChange();
  return useMutation<PaymentIncident, Error, { id: string }>({
    mutationFn: async ({ id }) => {
      const { data } = await apiClient.POST('/payments/incidents/{id}/resolve', { params: { path: { id } } });
      if (!data) throw new Error(EMPTY_RESPONSE);
      return data;
    },
    onSettled: refresh,
  });
};

/**
 * Pide a la pasarela anular la transacción del incidente (`POST /payments/incidents/{id}/refund`). El servidor es idempotente por
 * incidente: repetir no devuelve dos veces. Nada cambia en pantalla hasta que el servidor responde.
 */
export const useRefundIncident = () => {
  const refresh = useRefreshAfterIncidentChange();
  return useMutation<RefundRequested, Error, { id: string }>({
    mutationFn: async ({ id }) => {
      const { data } = await apiClient.POST('/payments/incidents/{id}/refund', { params: { path: { id } } });
      if (!data) throw new Error(EMPTY_RESPONSE);
      return data;
    },
    onSettled: refresh,
  });
};
