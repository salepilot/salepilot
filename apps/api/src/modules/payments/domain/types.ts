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
  /** Centavos de COP, igual que `Order.totalCop` y `amount_in_cents` de Wompi. */
  amountCents: number;
  currency: 'COP';
  url: string;
  status: AttemptStatus;
  transactionId: string | null;
  expiresAt: Date;
  createdAt: Date;
  resolvedAt: Date | null;
}

/** Lo que el servidor aplica al pedido cuando la pasarela informa un resultado. */
export type PaymentOutcome =
  | { kind: 'paid'; reference: string; at: Date }
  | { kind: 'failed' }
  | { kind: 'expired' }
  | { kind: 'refunded'; reference: string };
