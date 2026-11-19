import type { OrderStatus, PaymentStatus } from './orders.constants';

export interface OrderListFilters {
  orderStatus?: OrderStatus | undefined;
  paymentStatus?: PaymentStatus | undefined;
  contactId?: string | undefined;
  q?: string | undefined;
}

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (filters: OrderListFilters = {}) => [...orderKeys.lists(), filters] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
  /** Integraciones conectadas que habilitan crear guías y emitir facturas desde el pedido. */
  integrations: () => [...orderKeys.all, 'integrations'] as const,
  /** Historial de reembolsos de un pedido y lo que aún se puede devolver. */
  refunds: (id: string) => [...orderKeys.all, 'refunds', id] as const,
};

export const paymentIncidentKeys = {
  all: ['payment-incidents'] as const,
  list: (status: string) => [...paymentIncidentKeys.all, 'list', status] as const,
};
