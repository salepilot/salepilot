import type { components } from '@salepilot/contract';
import type { AttemptStatus, IncidentStatus, OrderView, PaymentAttempt, PaymentIncident, PaymentMode, PaymentOutcome, PaymentRefund, ProviderRecord, RefundStatus, RemoteTransaction } from '../domain/types.js';

export interface Clock {
  now(): Date;
}

/** Exige que el negocio pueda escribir (plan vigente). Lo implementa el módulo de planes vía `compose.ts`. */
export interface WriteGate {
  requireWritable(tenantId: string): Promise<void>;
}

/** Pasarelas conectadas de cada negocio. Toda consulta lleva `tenantId`. */
export interface ProviderStore {
  find(tenantId: string, provider: 'wompi'): Promise<ProviderRecord | null>;
  /** Crea o reemplaza las credenciales del negocio para esa pasarela. */
  upsert(record: ProviderRecord): Promise<void>;
  setStatus(tenantId: string, provider: 'wompi', status: ProviderRecord['status'], verifiedAt: Date): Promise<void>;
  remove(tenantId: string, provider: 'wompi'): Promise<boolean>;
  /** Pasarelas conectadas, la que lleva más tiempo sin verificarse primero. Recorrido global (trabajo diario). */
  listConnectedOldestFirst(limit: number): Promise<ProviderRecord[]>;
}

/** Intentos de cobro. La referencia es única por negocio; un pedido tiene a lo sumo un intento `pending`. */
export interface AttemptStore {
  /** `exists` si el pedido ya tiene un intento `pending` o la referencia ya existe. */
  insert(attempt: PaymentAttempt): Promise<'created' | 'exists'>;
  findPendingByOrder(tenantId: string, orderId: string): Promise<PaymentAttempt | null>;
  findByReference(tenantId: string, reference: string): Promise<PaymentAttempt | null>;
  /** `pending` → `expired`. `false` si el intento ya no estaba pendiente. */
  expire(tenantId: string, id: string, now: Date): Promise<boolean>;
  /** Registra el resultado que informó la pasarela. */
  record(tenantId: string, id: string, status: AttemptStatus, transactionId: string, now: Date): Promise<void>;
  /** Cierra los intentos pendientes del pedido, salvo `exceptId` si se indica (ya se pagó con ese, o se canceló el pedido). */
  expirePendingForOrder(tenantId: string, orderId: string, now: Date, exceptId: string | null): Promise<void>;
  findById(tenantId: string, id: string): Promise<PaymentAttempt | null>;
  /**
   * Reserva `cents` para un reembolso de forma atómica: solo si el intento está aprobado y lo ya devuelto o reservado más `cents`
   * no supera lo cobrado. Es el tope que impide devolver más de lo cobrado aunque dos peticiones lleguen a la vez.
   */
  reserveRefund(tenantId: string, id: string, cents: number): Promise<boolean>;
  /** Libera lo reservado por un reembolso que no se hizo. */
  releaseRefund(tenantId: string, id: string, cents: number): Promise<void>;
  /** La pasarela anuló la transacción completa: todo queda devuelto. */
  markFullyRefunded(tenantId: string, id: string): Promise<void>;
  /** Intentos pendientes de un negocio (al desconectar la pasarela o cambiar sus llaves). */
  listPendingByTenant(tenantId: string, limit: number): Promise<PaymentAttempt[]>;
  /** Pendientes cuyo vencimiento ya pasó, de todos los negocios. Recorrido global (trabajo programado). */
  listExpired(now: Date, limit: number): Promise<PaymentAttempt[]>;
}

/** Libro de reembolsos. Toda consulta lleva `tenantId`. La clave de idempotencia es única por negocio. */
export interface RefundStore {
  /** `exists` si la clave de idempotencia ya se usó. */
  insert(refund: PaymentRefund): Promise<'created' | 'exists'>;
  findByKey(tenantId: string, key: string): Promise<PaymentRefund | null>;
  find(tenantId: string, id: string): Promise<PaymentRefund | null>;
  /** Más recientes primero. */
  listByOrder(tenantId: string, orderId: string): Promise<PaymentRefund[]>;
  countByOrder(tenantId: string, orderId: string): Promise<number>;
  /** Cambia el estado solo si sigue en alguno de `from` (compare-and-set); `false` si ya cambió. */
  setStatus(tenantId: string, id: string, from: readonly RefundStatus[], to: RefundStatus, by: string | null, now: Date): Promise<boolean>;
  /** La pasarela confirmó la anulación total: los reembolsos en curso de esa transacción quedan confirmados. */
  confirmRequestedByTransaction(tenantId: string, transactionId: string, now: Date): Promise<void>;
  /** Hay un reembolso parcial (no total) en curso o confirmado sobre esa transacción. */
  hasPartialByTransaction(tenantId: string, transactionId: string): Promise<boolean>;
}

/** Tope de frecuencia de reembolsos por negocio (lo implementa `shared/rateLimit` vía `compose.ts`). Lanza 429 si se agotó. */
export interface RefundLimiter {
  hit(tenantId: string): Promise<void>;
}

/** Incidentes de dinero que no encajan con un pedido. Registrar el mismo (negocio, transacción, clase) dos veces es inocuo. */
export interface IncidentStore {
  record(incident: PaymentIncident): Promise<void>;
  find(tenantId: string, id: string): Promise<PaymentIncident | null>;
  /** Más recientes primero, por cursor. */
  list(tenantId: string, query: { status?: IncidentStatus; limit: number; cursor?: string }): Promise<{ items: PaymentIncident[]; next: string | null }>;
  /** Cambia el estado solo si sigue en alguno de `from` (compare-and-set); `false` si ya cambió. */
  setStatus(tenantId: string, id: string, from: readonly IncidentStatus[], to: IncidentStatus, now: Date): Promise<boolean>;
  /** Los incidentes abiertos de esa transacción pasan a `refund_requested` (se pidió el reembolso por otra vía). */
  markRefundRequestedByTransaction(tenantId: string, transactionId: string, now: Date): Promise<void>;
  /** La pasarela confirmó la anulación: los incidentes con reembolso pedido de esa transacción quedan resueltos. */
  resolveRefundedByTransaction(tenantId: string, transactionId: string, now: Date): Promise<void>;
  /** Incidente de dinero sin resolver del pedido, si lo hay. */
  unresolvedAlert(tenantId: string, orderId: string): Promise<'paid_on_cancelled' | 'duplicate_payment' | null>;
}

/** Limitador de frecuencia del webhook (lo implementa `shared/rateLimit` vía `compose.ts`). Lanza 429 si se agotó. */
export interface WebhookLimiter {
  hit(ip: string): Promise<void>;
}

/** Wompi. `valid` si reconoce la llave pública; `rejected` si no. Lanza `UpstreamError` por red, tiempo o 5xx. */
export interface WompiGateway {
  checkMerchant(mode: PaymentMode, publicKey: string): Promise<'valid' | 'rejected'>;
  /** Consulta una transacción directamente en la pasarela; `null` si no la conoce. Lanza `UpstreamError` por red, tiempo o 5xx. */
  fetchTransaction(mode: PaymentMode, transactionId: string): Promise<RemoteTransaction | null>;
  /**
   * Pide anular una transacción aprobada (reembolso total) con la llave privada del negocio. `accepted` no significa anulada: la
   * pasarela lo confirma después por su webhook. Lanza `UpstreamError` por red, tiempo o 5xx.
   */
  voidTransaction(mode: PaymentMode, privateKey: string, transactionId: string, amountCents: number): Promise<'accepted' | 'rejected'>;
}

/**
 * Pedidos (los implementa el módulo `orders` vía `compose.ts`). `find` lanza 404 `not_found` si no existe. `apply` aplica el
 * resultado del pago con compare-and-set y recalcula los totales del contacto; `false` si el estado del pedido ya no lo admite.
 */
export interface PayableOrders {
  find(tenantId: string, orderId: string): Promise<OrderView>;
  /** Referencia del cobro en la pasarela que pagó el pedido; `null` si no se pagó en línea. */
  referenceOf(tenantId: string, orderId: string): Promise<string | null>;
  /** Suma un reembolso confirmado al pedido (parcial o total) y recalcula los totales del contacto; `false` si el pedido no lo admite. */
  applyRefund(tenantId: string, orderId: string, amountCop: number): Promise<boolean>;
  apply(tenantId: string, orderId: string, outcome: PaymentOutcome): Promise<boolean>;
}

/** Tienda (la implementa el módulo `store` vía `compose.ts`). */
export interface StoreBridge {
  /** Estado de pagos tal como lo ve el panel (pasarelas, métodos manuales y dirección de eventos). */
  settings(tenantId: string): Promise<components['schemas']['StorePaymentSettings']>;
  /** Si la tienda está publicada y se quedó sin ningún método de pago, la devuelve a borrador. */
  revertIfNoPaymentMethod(tenantId: string): Promise<void>;
  /** Dirección a la que vuelve la persona tras pagar: la página de su pedido en la tienda. */
  returnUrl(tenantId: string, orderId: string): Promise<string>;
}
