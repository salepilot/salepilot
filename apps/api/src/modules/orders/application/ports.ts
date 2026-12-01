import type { InvoiceRecord, OrderFilter, OrderRecord, OrderStatus, PaymentMethodKind, PaymentStatus, ShipmentRecord } from '../domain/types.js';

export interface Clock {
  now(): Date;
}

export interface WriteGate {
  requireWritable(tenantId: string): Promise<void>;
}

/** Resuelve la tienda publicada por el host (la implementa `store` vía `compose.ts`); 404 `store_unavailable` si no hay. */
export interface ShopTenant {
  resolve(host: string): Promise<{ tenantId: string }>;
}

export interface OrderPage {
  items: OrderRecord[];
  next: string | null;
}

export interface TransitionPatch {
  orderStatus: OrderStatus;
  cancelReason?: string | null;
  trackingNumber?: string | null;
  carrier?: string | null;
  stockReleased?: boolean;
}

/** Cambio del estado de pago. Solo se aplica si el pedido sigue en alguno de los estados `from` (compare-and-set). */
export interface PaymentPatch {
  from: readonly PaymentStatus[];
  paymentStatus: PaymentStatus;
  paidAt?: Date;
  paymentReference?: string;
  paymentMethodKind?: PaymentMethodKind;
  /** El pedido queda devuelto por completo: `refundedCop` pasa a ser `totalCop`. */
  refundedToTotal?: boolean;
  /** Exige que el pedido haya sido pagado con esta referencia (para revertir un pago). */
  requireReference?: string;
}

/** Pedidos de cada negocio. Toda consulta lleva `tenantId`. */
export interface OrderStore {
  /** `exists` si ese checkout ya tiene pedido (índice único): completar es idempotente. */
  insert(order: OrderRecord): Promise<'created' | 'exists'>;
  /** Siguiente número de pedido del negocio (contador atómico). */
  nextSequence(tenantId: string): Promise<number>;
  findById(tenantId: string, id: string): Promise<OrderRecord | null>;
  findByCheckout(tenantId: string, checkoutId: string): Promise<OrderRecord | null>;
  /** Cuáles de estos números de pedido ya existen. */
  existingNumbers(tenantId: string, numbers: readonly string[]): Promise<string[]>;
  list(tenantId: string, filter: OrderFilter, query: { limit: number; cursor?: string }): Promise<OrderPage>;
  /** Cambia el estado solo si sigue siendo `from` (control de concurrencia); `null` si ya cambió o no existe. */
  transition(tenantId: string, id: string, from: OrderStatus, patch: TransitionPatch): Promise<OrderRecord | null>;
  /** Aplica un cambio del estado de pago de forma atómica; `null` si el pedido ya no estaba en un estado de origen. */
  applyPayment(tenantId: string, id: string, patch: PaymentPatch): Promise<OrderRecord | null>;
  /**
   * Suma un reembolso confirmado de forma atómica: solo si el pedido está pagado (o ya parcialmente reembolsado) y lo devuelto no
   * supera lo cobrado. Pasa a `refunded` si ya se devolvió todo, o a `partially_refunded`. `null` si no lo admite.
   */
  applyRefund(tenantId: string, id: string, amountCop: number): Promise<OrderRecord | null>;
  /** Guarda la guía solo si el pedido sigue sin ella y en uno de los estados `statuses`; `null` si ya no cumple (carrera). */
  setShipment(tenantId: string, id: string, shipment: ShipmentRecord, statuses: readonly OrderStatus[]): Promise<OrderRecord | null>;
  /**
   * Guarda la factura solo si el pedido está pagado y no tiene una emitida o pendiente (una `rejected` se reemplaza). Todo intento queda en
   * el historial del pedido. `null` si ya no cumple.
   */
  setInvoice(tenantId: string, id: string, invoice: InvoiceRecord): Promise<OrderRecord | null>;
  /** Pedidos sin confirmar de ese teléfono en el negocio. */
  countPendingByPhone(tenantId: string, phone: string): Promise<number>;
  /** Pedidos sin confirmar ni pagar creados antes del límite de su forma de pago (entre todos los negocios, para el trabajo). */
  listExpiredUnpaid(before: Partial<Record<PaymentMethodKind, Date>>, limit: number): Promise<Array<{ tenantId: string; id: string }>>;
  /** Cancela solo si sigue sin confirmar y sin pago; `null` si entretanto se pagó o alguien lo cambió. */
  cancelUnpaid(tenantId: string, id: string, reason: string): Promise<OrderRecord | null>;
  /** Marca que el inventario del pedido ya se devolvió (una sola vez). `false` si ya estaba devuelto. */
  markStockReleased(tenantId: string, id: string): Promise<boolean>;
  /** Pedidos del contacto que cuentan para sus totales (5C): cantidad y suma. */
  totalsFor(tenantId: string, contactId: string): Promise<{ count: number; spentCop: number }>;
  anonymizeContact(tenantId: string, contactId: string): Promise<void>;
}

export interface StockLine {
  productId: string;
  variantId: string;
  quantity: number;
}

/**
 * Inventario del catálogo (lo implementa el módulo de catálogo vía `compose.ts`). `reserve` descuenta de forma atómica:
 * solo si hay existencias; si alguna línea no alcanza, devuelve lo ya descontado y dice cuál falló. Sin transacciones.
 */
export interface StockLedger {
  reserve(tenantId: string, lines: readonly StockLine[]): Promise<{ ok: true } | { ok: false; productId: string; available: number }>;
  release(tenantId: string, lines: readonly StockLine[]): Promise<void>;
}

/** Cobros en línea (los implementa el módulo `payments` vía `compose.ts`). */
export interface PaymentGateway {
  /** El pedido se canceló: se cierran sus cobros pendientes para no ofrecer ni reutilizar un enlace de pago. */
  onCancelled(tenantId: string, orderId: string): Promise<void>;
  /** Incidente de dinero sin resolver de este pedido (se pagó cancelado o se cobró dos veces), si lo hay. */
  alertFor(tenantId: string, orderId: string): Promise<'paid_on_cancelled' | 'duplicate_payment' | null>;
}

/**
 * Aviso de un cambio del pedido para el panel (lo implementa conversaciones vía compose.ts): el evento en tiempo real y, si el
 * pedido salió de una conversación, un mensaje del sistema en ella. Un fallo del aviso nunca revierte el cambio del pedido.
 */
export interface OrderNotice {
  type: 'order.created' | 'order.status_changed' | 'payment.confirmed';
  tenantId: string;
  conversationId: string | null;
  /** Sin datos personales del cliente. */
  data: {
    orderId: string;
    orderNumber: string;
    contactId: string;
    conversationId: string | null;
    kind: 'created' | 'status_changed' | 'payment_changed';
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
    occurredAt: string;
  };
  text: string;
}

export interface OrderNotifier {
  notify(notice: OrderNotice): Promise<void>;
}

/** Contactos (los implementa el módulo `contacts` vía `compose.ts`). */
export interface ContactGateway {
  findOrCreate(
    tenantId: string,
    input: { fullName: string; phone: string; email: string | null },
  ): Promise<{ id: string; fullName: string; phone: string }>;
  setTotals(tenantId: string, contactId: string, totals: { count: number; spentCop: number }): Promise<void>;
}

/** Conversación de origen de una compra (la implementa el módulo `conversations` vía `compose.ts`). */
export interface ConversationOrigin {
  /** Id de la conversación abierta más reciente del contacto, o `null` si no hay. */
  originOf(tenantId: string, contactId: string): Promise<string | null>;
}

/** Acceso de quien compra sin cuenta: token del pedido y sesión corta en cookie. Sin estado: se deriva de un secreto. */
export interface OrderAccess {
  tokenFor(orderId: string): string;
  verifyToken(orderId: string, token: string): boolean;
  /** Valor firmado de la cookie de sesión y su vencimiento. */
  sessionFor(orderId: string, now: Date): { value: string; expiresAt: Date };
  verifySession(orderId: string, value: string | undefined, now: Date): boolean;
}
