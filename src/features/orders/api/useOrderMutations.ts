import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { orderKeys } from './queryKeys';
import { mapOrderDtoToViewModel, type OrderViewModel } from './mappers';
import { EMPTY_ORDER_ERROR, INVOICING_PROVIDERS, SHIPPING_PROVIDERS, type OrderStatus } from './orders.constants';

export interface UpdateOrderStatusInput {
  id: string;
  /** Estado nuevo. */
  orderStatus: OrderStatus;
  /** Estado que la persona vio al abrir el pedido (el servidor detecta si otra persona lo cambió). */
  fromStatus: OrderStatus;
}

/** Cambia el estado del pedido en el servidor (PATCH /orders/{id}/status). */
export const useUpdateOrderStatus = () => {
  const queryClient = useQueryClient();

  return useMutation<OrderViewModel, Error, UpdateOrderStatusInput>({
    mutationFn: async ({ id, orderStatus, fromStatus }) => {
      const { data } = await apiClient.PATCH('/orders/{id}/status', {
        params: { path: { id } },
        body: { orderStatus, fromStatus },
      });
      if (!data) throw new Error(EMPTY_ORDER_ERROR);
      return mapOrderDtoToViewModel(data);
    },
    onSuccess: (order) => {
      queryClient.setQueryData(orderKeys.detail(order.id), order);
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(variables.id) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
};

/** Una integración conectada que permite crear guías o emitir facturas. */
export interface FulfillmentIntegration {
  id: string;
  name: string;
  provider: string;
}

/** Transportadoras y proveedores de facturación conectados; solo se consulta si la persona puede usarlos. */
export const useFulfillmentIntegrations = (enabled: boolean) =>
  useQuery({
    queryKey: orderKeys.integrations(),
    enabled,
    // Las integraciones se conectan en Canales (otra feature): al volver al pedido se vuelven a leer.
    refetchOnMount: 'always',
    queryFn: async () => {
      const { data } = await apiClient.GET('/integrations', { params: { query: { limit: 100 } } });
      if (!data) throw new Error(EMPTY_ORDER_ERROR);
      const shipping: FulfillmentIntegration[] = [];
      const invoicing: FulfillmentIntegration[] = [];
      for (const integration of data.items) {
        if (integration.status !== 'connected') continue;
        const entry = { id: integration.id, name: integration.name, provider: integration.provider };
        if (SHIPPING_PROVIDERS.some((provider) => provider === integration.provider)) shipping.push(entry);
        if (INVOICING_PROVIDERS.some((provider) => provider === integration.provider)) invoicing.push(entry);
      }
      return { shipping, invoicing };
    },
  });

const useFulfillmentMutation = (path: '/orders/{id}/shipment' | '/orders/{id}/invoice') => {
  const queryClient = useQueryClient();
  return useMutation<OrderViewModel, Error, { id: string; integrationId?: string }>({
    mutationFn: async ({ id, integrationId }) => {
      const body = integrationId ? { integrationId } : {};
      const { data } = await apiClient.POST(path, { params: { path: { id } }, body });
      if (!data) throw new Error(EMPTY_ORDER_ERROR);
      return mapOrderDtoToViewModel(data);
    },
    onSuccess: (order) => {
      queryClient.setQueryData(orderKeys.detail(order.id), order);
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(variables.id) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
};

/** Crea la guía de envío con la transportadora conectada (POST /orders/{id}/shipment). */
export const useCreateShipment = () => useFulfillmentMutation('/orders/{id}/shipment');

/** Emite la factura electrónica con el proveedor conectado (POST /orders/{id}/invoice). */
export const useCreateInvoice = () => useFulfillmentMutation('/orders/{id}/invoice');
