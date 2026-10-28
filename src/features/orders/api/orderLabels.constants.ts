import type { TranslationKey } from '@/shared/i18n/types';
import type { OrderStatus, PaymentMethod, PaymentStatus } from './orders.constants';

/** Claves de traducción de cada valor del contrato (no es texto visible). */
export const ORDER_STATUS_LABEL: Record<OrderStatus, TranslationKey> = {
  pending_confirmation: 'ordersUi.status.pending_confirmation',
  confirmed: 'ordersUi.status.confirmed',
  preparing: 'ordersUi.status.preparing',
  shipped: 'ordersUi.status.shipped',
  delivered: 'ordersUi.status.delivered',
  cancelled: 'ordersUi.status.cancelled',
  returned: 'ordersUi.status.returned',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, TranslationKey> = {
  pending: 'ordersUi.payment.pending',
  authorized: 'ordersUi.payment.authorized',
  paid: 'ordersUi.payment.paid',
  failed: 'ordersUi.payment.failed',
  expired: 'ordersUi.payment.expired',
  pay_on_delivery: 'ordersUi.payment.pay_on_delivery',
  refunded: 'ordersUi.payment.refunded',
  partially_refunded: 'ordersUi.payment.partially_refunded',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, TranslationKey> = {
  hosted_redirect: 'ordersUi.method.hosted_redirect',
  cash_on_delivery: 'ordersUi.method.cash_on_delivery',
  bank_transfer: 'ordersUi.method.bank_transfer',
  cash_voucher: 'ordersUi.method.cash_voucher',
};

/** Acción de cambio de estado: texto del botón por estado de destino. */
export const ORDER_ACTION_LABEL: Record<OrderStatus, TranslationKey> = {
  pending_confirmation: 'ordersUi.action.pending_confirmation',
  confirmed: 'ordersUi.action.confirmed',
  preparing: 'ordersUi.action.preparing',
  shipped: 'ordersUi.action.shipped',
  delivered: 'ordersUi.action.delivered',
  cancelled: 'ordersUi.action.cancelled',
  returned: 'ordersUi.action.returned',
};
