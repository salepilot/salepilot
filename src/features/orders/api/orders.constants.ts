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
 * Transiciones que ofrece la pantalla (`api/openapi.yaml`, estados del pedido). El servidor las valida de nuevo:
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

/** Proveedores de transportadora y de facturación (api/openapi.yaml: Integration.provider). */
export const SHIPPING_PROVIDERS = ['servientrega', 'coordinadora', 'interrapidisimo'] as const;
export const INVOICING_PROVIDERS = ['siigo', 'alegra'] as const;

/** Estados del pedido en los que se puede crear la guía; la factura exige pago aprobado. */
export const SHIPMENT_ELIGIBLE_STATUSES: readonly OrderStatus[] = ['confirmed', 'preparing'];
export const INVOICE_ELIGIBLE_PAYMENT: PaymentStatus = 'paid';

/** Códigos con que el servidor rechaza crear una guía o una factura. */
export const FULFILLMENT_ERROR_CODES = {
  notConnected: 'integration_not_connected',
  notEligible: 'order_not_eligible',
  shipmentExists: 'shipment_exists',
  invoiceExists: 'invoice_exists',
  shipmentRejected: 'shipment_rejected',
  invoiceRejected: 'invoice_rejected',
} as const;
