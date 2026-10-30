import type { components } from '@/shared/api';
import type { TranslationKey } from '@/shared/i18n/types';

export type ContactOrder = components['schemas']['Order'];

/** Pedidos más recientes que muestra el panel del chat; el listado completo vive en Pedidos. */
export const CONTACT_ORDERS_LIMIT = 10;

/** Claves de traducción de cada valor del contrato (no es texto visible). */
export const CONTACT_ORDER_STATUS_LABEL: Record<ContactOrder['orderStatus'], TranslationKey> = {
  pending_confirmation: 'ordersUi.status.pending_confirmation',
  confirmed: 'ordersUi.status.confirmed',
  preparing: 'ordersUi.status.preparing',
  shipped: 'ordersUi.status.shipped',
  delivered: 'ordersUi.status.delivered',
  cancelled: 'ordersUi.status.cancelled',
  returned: 'ordersUi.status.returned',
};

export const CONTACT_ORDER_PAYMENT_LABEL: Record<ContactOrder['paymentStatus'], TranslationKey> = {
  pending: 'ordersUi.payment.pending',
  authorized: 'ordersUi.payment.authorized',
  paid: 'ordersUi.payment.paid',
  failed: 'ordersUi.payment.failed',
  expired: 'ordersUi.payment.expired',
  pay_on_delivery: 'ordersUi.payment.pay_on_delivery',
  refunded: 'ordersUi.payment.refunded',
  partially_refunded: 'ordersUi.payment.partially_refunded',
};

type StatusVariant = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

export const CONTACT_ORDER_STATUS_VARIANT: Record<ContactOrder['orderStatus'], StatusVariant> = {
  pending_confirmation: 'warning',
  confirmed: 'primary',
  preparing: 'neutral',
  shipped: 'primary',
  delivered: 'success',
  cancelled: 'danger',
  returned: 'danger',
};

export const EMPTY_CONTACT_ORDERS_ERROR = 'empty_contact_orders';
