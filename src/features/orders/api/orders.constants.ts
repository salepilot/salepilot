import { PANEL_CONTACT_PARAM } from '@/shared/navigation';
import type { components } from '@/shared/api';

export type OrderStatus = components['schemas']['Order']['orderStatus'];
export type PaymentStatus = components['schemas']['Order']['paymentStatus'];
export type PaymentMethod = components['schemas']['Order']['paymentMethodKind'];

/** Moneda única de la primera versión. */
export const ORDER_CURRENCY = 'COP';

/** Parámetros de URL de la lista de pedidos. */
export const ORDER_PARAMS = {
  query: 'q',
  status: 'status',
  paymentStatus: 'paymentStatus',
  /** Pedidos de un solo contacto (llega desde su ficha). */
  contactId: PANEL_CONTACT_PARAM,
  cursor: 'cursor',
  /** Vista de la lista: tabla o tarjetas (se guarda en la dirección). */
  view: 'view',
} as const;

export const ORDER_VIEWS = ['table', 'cards'] as const;
export type OrderView = (typeof ORDER_VIEWS)[number];

export const parseOrderView = (value: string | null | undefined): OrderView =>
  ORDER_VIEWS.find((view) => view === value) ?? 'table';

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'pending_confirmation',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

export const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  'pending',
  'authorized',
  'paid',
  'failed',
  'expired',
  'pay_on_delivery',
  'refunded',
  'partially_refunded',
];

/**
 * Transiciones que ofrece la pantalla (docs/contrato-insumos.md 3.3). El servidor las valida de nuevo:
 * esto es experiencia de usuario, no seguridad.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_confirmation: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  returned: [],
};

/** Estados que solo pueden aplicar owner y admin. */
export const OWNER_ADMIN_ONLY_STATUSES: readonly OrderStatus[] = ['cancelled'];

export const ORDER_ERROR_CODES = {
  conflict: 'order_conflict',
  invalidTransition: 'invalid_transition',
} as const;

export const EMPTY_ORDER_ERROR = 'empty_order';
