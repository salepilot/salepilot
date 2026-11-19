import type { OrderRecord, OrderStatus } from './types.js';

/** PROPUESTA (ajustable): límites de pedidos. */
export const ORDER_LIMITS = {
  pageSize: 20,
  maxPageSize: 100,
  searchMax: 100,
  /** Un pedido consultado sin cuenta: la sesión corta dura estos minutos. */
  accessSessionMinutes: 30,
} as const;

/**
 * Transiciones que admite el panel (contrato 0.2.0): pending_confirmation → confirmed | cancelled; confirmed → preparing |
 * cancelled; preparing → shipped | cancelled; shipped → delivered. Todo lo demás es 409 `invalid_transition`.
 */
export const TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  pending_confirmation: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  returned: [],
};

export const canTransition = (from: OrderStatus, to: OrderStatus): boolean => TRANSITIONS[from].includes(to);

/** Número visible del pedido: `PED-000123`. */
export const formatOrderNumber = (sequence: number): string => `PED-${String(sequence).padStart(6, '0')}`;

/**
 * Qué pedidos cuentan en los totales del contacto (decisiones 5C, PROPUESTA aceptada): pago confirmado, o contra entrega ya
 * entregado. No cuentan cancelados ni devueltos. Los reembolsos totales no cuentan; los parciales sí y aportan lo pagado menos lo
 * devuelto (`refundedCop`, ver `spentOf`).
 */
/** Pesos que un pedido aporta a `totalSpentCop`: lo cobrado menos lo devuelto (solo cambia en un reembolso parcial). */
export const spentOf = (order: Pick<OrderRecord, 'paymentStatus' | 'totalCop'> & { refundedCop?: number | undefined }): number =>
  order.paymentStatus === 'partially_refunded' ? Math.max(0, order.totalCop - (order.refundedCop ?? 0)) : order.totalCop;

export const countsForTotals = (order: Pick<OrderRecord, 'orderStatus' | 'paymentStatus'>): boolean => {
  if (order.orderStatus === 'cancelled' || order.orderStatus === 'returned') return false;
  if (order.paymentStatus === 'paid' || order.paymentStatus === 'partially_refunded') return true;
  return order.paymentStatus === 'pay_on_delivery' && order.orderStatus === 'delivered';
};
