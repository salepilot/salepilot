import type { OrderNotice } from '../application/ports.js';
import type { OrderRecord, OrderStatus, PaymentStatus } from './types.js';

export type NoticeChange = 'created' | 'status' | 'paid' | 'payment';

const ORDER_LABEL: Readonly<Record<OrderStatus, string>> = {
  pending_confirmation: 'pendiente de confirmación',
  confirmed: 'confirmado',
  preparing: 'en preparación',
  shipped: 'enviado',
  delivered: 'entregado',
  cancelled: 'cancelado',
  returned: 'devuelto',
};

const PAYMENT_LABEL: Readonly<Record<PaymentStatus, string>> = {
  pending: 'pendiente',
  authorized: 'autorizado',
  paid: 'pagado',
  failed: 'fallido',
  expired: 'vencido',
  pay_on_delivery: 'contra entrega',
  refunded: 'reembolsado',
  partially_refunded: 'reembolsado parcialmente',
};

/**
 * Aviso de un cambio del pedido. `payment.confirmed` es solo cuando el pago pasa a pagado; los demás cambios de pago
 * (fallido, vencido, reembolso) viajan como `order.status_changed` con `kind: payment_changed`. Sin datos personales.
 */
export const orderNoticeOf = (order: OrderRecord, change: NoticeChange, at: Date): OrderNotice => {
  const kind = change === 'created' ? 'created' : change === 'status' ? 'status_changed' : 'payment_changed';
  const type = change === 'created' ? 'order.created' : change === 'paid' ? 'payment.confirmed' : 'order.status_changed';
  const text =
    change === 'created'
      ? `Pedido ${order.orderNumber} creado.`
      : change === 'status'
        ? `Pedido ${order.orderNumber}: ${ORDER_LABEL[order.orderStatus]}.`
        : `Pago del pedido ${order.orderNumber}: ${PAYMENT_LABEL[order.paymentStatus]}.`;
  return {
    type,
    tenantId: order.tenantId,
    conversationId: order.conversationId,
    data: {
      orderId: order.id,
      orderNumber: order.orderNumber,
      contactId: order.contactId,
      conversationId: order.conversationId,
      kind,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      occurredAt: at.toISOString(),
    },
    text,
  };
};
