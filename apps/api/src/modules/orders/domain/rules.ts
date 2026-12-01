import type { OrderRecord, OrderStatus } from './types.js';

/** PROPUESTA (ajustable): límites de pedidos. */
export const ORDER_LIMITS = {
  pageSize: 20,
  maxPageSize: 100,
  searchMax: 100,
  /** Un pedido consultado sin cuenta: la sesión corta dura estos minutos. */
  accessSessionMinutes: 30,
  /** PROPUESTA (ajustable): pedidos sin confirmar que un mismo teléfono puede tener a la vez en una tienda. */
  maxPendingPerPhone: 5,
  /** Pedidos que cancela cada corrida del trabajo de pedidos sin pago. */
  cancelUnpaidBatch: 100,
} as const;

/**
 * PROPUESTA (ajustable): horas que un pedido sin confirmar y sin pago retiene inventario antes de cancelarse, según cómo se
 * iba a pagar. Contra entrega no vence: lo confirma o cancela el negocio.
 */
export const UNPAID_ORDER_TTL_HOURS = { hosted_redirect: 24, bank_transfer: 72, cash_voucher: 72 } as const;
export const UNPAID_PAYMENT_STATUSES = ['pending', 'failed', 'expired'] as const;
export const UNPAID_CANCEL_REASON = 'No recibimos el pago a tiempo.';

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
