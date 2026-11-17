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

/** Entitlement que habilita cobrar un pedido con enlace de pago dentro del chat. */
export const PAYMENTS_IN_CHAT_FEATURE = 'payments.in_chat' as const;

/** Apertura del enlace de pago en una pestaña nueva, sin ceder el contexto de la conversación. */
export const EXTERNAL_LINK_TARGET = '_blank' as const;
export const EXTERNAL_LINK_REL = 'noopener noreferrer' as const;

/** Estados de pago que admiten generar un enlace de pago (`POST /orders/{id}/payment-link`). */
const CHARGEABLE_PAYMENT_STATUSES: readonly ContactOrder['paymentStatus'][] = ['pending', 'authorized', 'failed', 'expired'];

export const isChargeableOrder = (order: ContactOrder): boolean => CHARGEABLE_PAYMENT_STATUSES.includes(order.paymentStatus);
