import type { components } from '@salepilot/contract';

export type PaymentProviderView = components['schemas']['StorePaymentProvider'];
export type OrderView = components['schemas']['Order'];
export type PaymentStatus = OrderView['paymentStatus'];
export type OrderStatus = OrderView['orderStatus'];

/** `test` = sandbox de Wompi; `live` = producción. Se deduce del prefijo de la llave pública. */
export type PaymentMode = 'test' | 'live';

export interface WompiSecrets {
  publicKey: string;
  privateKey: string;
  eventsSecret: string;
  integritySecret: string;
}

/**
 * Pasarela conectada de un negocio. Un documento por negocio y pasarela. La llave pública no es secreta (viaja en la
 * dirección de cobro); las otras tres se guardan cifradas por campo y nunca se devuelven.
 */
export interface ProviderRecord {
  tenantId: string;
  provider: 'wompi';
  status: 'connected' | 'invalid_credentials';
  mode: PaymentMode;
  /** Últimos 4 caracteres de la llave pública, para reconocer la cuenta. */
  keyHint: string;
  lastVerifiedAt: Date | null;
  publicKey: string;
  sealed: { privateKey: string; eventsSecret: string; integritySecret: string };
  createdAt: Date;
  updatedAt: Date;
}

export type AttemptStatus = 'pending' | 'approved' | 'declined' | 'voided' | 'error' | 'expired';

/**
 * Un intento de cobro de un pedido: una referencia única en la pasarela y la dirección de pago que se le dio a la persona.
 * Un pedido tiene a lo sumo un intento `pending` a la vez (índice parcial único).
 */
export interface PaymentAttempt {
  id: string;
  tenantId: string;
  orderId: string;
  provider: 'wompi';
  reference: string;
  /** Centavos de COP, como `amount_in_cents` de Wompi. `Order.totalCop` está en pesos: se convierte con `copToCents`. */
  amountCents: number;
  currency: 'COP';
  url: string;
  status: AttemptStatus;
  transactionId: string | null;
  expiresAt: Date;
  createdAt: Date;
  resolvedAt: Date | null;
  /** Centavos de esta transacción ya devueltos o reservados por reembolsos en curso; nunca supera `amountCents`. */
  refundReservedCents: number;
}

/**
 * Algo que una persona debe revisar y que el servidor no puede resolver solo: dinero recibido que no encaja con un pedido.
 * No contiene llaves, cuerpos de eventos ni datos personales: solo ids y la clase de problema.
 */
export type IncidentKind =
  /** Se pagó un pedido ya cancelado o devuelto (el enlace seguía vigente en la pasarela): reembolso manual. */
  | 'paid_on_cancelled'
  /** Se aprobó un segundo cobro de un pedido que ya estaba pagado con otra referencia: reembolso manual. */
  | 'duplicate_payment'
  /** Un evento firmado cuyo monto o moneda no coincide con el intento. */
  | 'amount_mismatch'
  /** La pasarela no confirmó la transacción que decía el evento (estado, referencia o monto distintos). */
  | 'unconfirmed';

export type RefundStatus = 'requested' | 'confirmed' | 'rejected';

/**
 * Un reembolso. Es el libro de cuentas de lo que sale hacia la pasarela: cada uno guarda quién lo pidió, cuándo, por qué y con
 * qué clave de idempotencia. Nace `requested` y su monto queda reservado en el intento hasta que se confirme o se descarte.
 */
export interface PaymentRefund {
  id: string;
  tenantId: string;
  orderId: string | null;
  attemptId: string;
  transactionId: string;
  amountCents: number;
  /** Lo que pidió la persona en pesos; `null` si pidió «todo lo que queda». Sirve para detectar claves reutilizadas con otros datos. */
  requestedAmountCop: number | null;
  isTotal: boolean;
  reason: string;
  status: RefundStatus;
  idempotencyKey: string;
  requestedBy: string;
  requestedAt: Date;
  resolvedAt: Date | null;
  resolvedBy: string | null;
}

export type IncidentStatus = 'open' | 'refund_requested' | 'resolved';

export interface PaymentIncident {
  id: string;
  tenantId: string;
  orderId: string | null;
  kind: IncidentKind;
  status: IncidentStatus;
  reference: string;
  transactionId: string;
  createdAt: Date;
  refundRequestedAt: Date | null;
  resolvedAt: Date | null;
}

/** Incidentes en los que hay dinero de un cliente que se puede devolver desde SalePilot. */
export const REFUNDABLE_INCIDENTS: readonly IncidentKind[] = ['paid_on_cancelled', 'duplicate_payment'];

/** Transacción tal como la informa la pasarela al consultarla directamente. */
export interface RemoteTransaction {
  status: string;
  reference: string;
  amountCents: number;
  currency: string;
}

/** Lo que el servidor aplica al pedido cuando la pasarela informa un resultado. */
export type PaymentOutcome =
  | { kind: 'paid'; reference: string; at: Date }
  | { kind: 'failed' }
  | { kind: 'expired' }
  | { kind: 'refunded'; reference: string };
