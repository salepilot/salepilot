import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { orderKeys, paymentIncidentKeys } from './queryKeys';
import type { OrderRefund, RefundRequested } from './payments.constants';

const EMPTY_RESPONSE = 'La respuesta del servidor llegó vacía.';

export interface OrderRefundsView {
  /** Pesos que aún se pueden devolver (cobrado menos lo devuelto y lo reservado por reembolsos en curso). */
  refundableCop: number;
  items: OrderRefund[];
}

/** Historial de reembolsos del pedido. Solo owner y admin lo piden (el servidor responde 403 al resto). */
export const useOrderRefunds = (orderId: string | undefined, enabled: boolean) =>
  useQuery<OrderRefundsView, Error>({
    queryKey: orderKeys.refunds(orderId ?? ''),
    enabled: enabled && Boolean(orderId),
    queryFn: async () => {
      if (!orderId) return { refundableCop: 0, items: [] };
      const { data } = await apiClient.GET('/orders/{id}/refunds', { params: { path: { id: orderId } } });
      if (!data) throw new Error(EMPTY_RESPONSE);
      return { refundableCop: data.refundableCop, items: data.items };
    },
    // Es dinero: siempre se relee al abrir el pedido.
    staleTime: 0,
    refetchOnMount: 'always',
  });

export interface RequestOrderRefundInput {
  orderId: string;
  /** Clave de idempotencia de esta intención: repetirla con los mismos datos no devuelve dos veces. */
  idempotencyKey: string;
  /** Pesos por devolver; sin él se devuelve todo lo que queda. */
  amountCop?: number | undefined;
  reason: string;
}

/** Lo que cambia con un reembolso: el pedido, su historial, los listados y los incidentes. */
const useRefreshAfterRefund = () => {
  const queryClient = useQueryClient();
  return (orderId: string) => {
    void queryClient.invalidateQueries({ queryKey: orderKeys.refunds(orderId) });
    void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
    void queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    void queryClient.invalidateQueries({ queryKey: paymentIncidentKeys.all });
  };
};

/** Pide el reembolso, total o parcial (`POST /orders/{id}/refund`). El estado del pedido no cambia hasta que se confirme. */
export const useRequestOrderRefund = () => {
  const refresh = useRefreshAfterRefund();
  return useMutation<RefundRequested, Error, RequestOrderRefundInput>({
    mutationFn: async ({ orderId, idempotencyKey, amountCop, reason }) => {
      const { data } = await apiClient.POST('/orders/{id}/refund', {
        params: { path: { id: orderId }, header: { 'Idempotency-Key': idempotencyKey } },
        body: { reason, ...(amountCop === undefined ? {} : { amountCop }) },
      });
      if (!data) throw new Error(EMPTY_RESPONSE);
      return data;
    },
    onSettled: (_data, _error, variables) => refresh(variables.orderId),
  });
};

/** El propietario confirma o descarta un reembolso en curso (`POST /orders/{id}/refunds/{refundId}/resolution`). */
export const useResolveOrderRefund = () => {
  const refresh = useRefreshAfterRefund();
  return useMutation<OrderRefund, Error, { orderId: string; refundId: string; outcome: 'confirmed' | 'rejected' }>({
    mutationFn: async ({ orderId, refundId, outcome }) => {
      const { data } = await apiClient.POST('/orders/{id}/refunds/{refundId}/resolution', {
        params: { path: { id: orderId, refundId } },
        body: { outcome },
      });
      if (!data) throw new Error(EMPTY_RESPONSE);
      return data;
    },
    onSettled: (_data, _error, variables) => refresh(variables.orderId),
  });
};

/** Clave de idempotencia nueva para una intención de reembolso (cumple `[\w.:-]{8,200}`). */
export const newRefundKey = (): string => `refund_${crypto.randomUUID()}`;
