import { createHash, timingSafeEqual } from 'node:crypto';
import type { FieldError } from '../../../shared/errors.js';
import type { RateLimitRule } from '../../../shared/rateLimit/rateLimiter.js';
import type { AttemptStatus, OrderView, PaymentMode, PaymentOutcome, PaymentStatus, WompiSecrets } from './types.js';

/** PROPUESTA (ajustable): política de cobros en línea. Se cambia aquí y en ninguna otra parte. */
export const PAYMENT_POLICY = {
  /** Vigencia de una dirección de cobro. El pedido conserva su inventario mientras espera el pago. */
  linkTtlMinutes: 24 * 60,
  /** Intentos vencidos que atiende cada corrida del trabajo de expiración. */
  expireBatch: 200,
  /** Pasarelas que revisa cada corrida de la verificación diaria. */
  verifyBatch: 100,
  /** Tamaño máximo del cuerpo de un evento de Wompi. */
  webhookBodyLimitBytes: 64 * 1024,
  /** Pendientes que se cierran por corrida al desconectar o cambiar las llaves de un negocio. */
  closeBatch: 500,
  /** Reembolsos que admite un pedido desde SalePilot (cuenta los rechazados: frena el abuso). Los demás van por la pasarela. */
  maxRefundsPerOrder: 10,
  /** Largo del motivo de un reembolso. */
  reasonMin: 3,
  reasonMax: 200,
} as const;

/** PROPUESTA (ajustable): reembolsos pedidos por hora y por negocio. Un negocio real devuelve pocos; el tope frena una cuenta comprometida. */
export const REFUND_RATE_LIMIT: RateLimitRule = { scope: 'payments-refund', limit: 30, windowSeconds: 3600 };

const CONTROL_CHARACTERS = /\p{Cc}/u;

/** Motivo de un reembolso: texto simple de 3 a 200 caracteres, sin caracteres de control. `null` si no es válido. */
export const cleanRefundReason = (reason: string): string | null => {
  const text = reason.trim();
  return text.length >= PAYMENT_POLICY.reasonMin && text.length <= PAYMENT_POLICY.reasonMax && !CONTROL_CHARACTERS.test(text) ? text : null;
};

const IDEMPOTENCY_KEY = /^[\w.:-]{8,200}$/;
export const isValidIdempotencyKey = (key: string): boolean => IDEMPOTENCY_KEY.test(key);

/** PROPUESTA (ajustable): eventos por minuto y por IP al webhook. Wompi envía pocos por cobro; el tope solo frena abusos. */
export const WEBHOOK_RATE_LIMIT: RateLimitRule = { scope: 'payments-webhook', limit: 300, windowSeconds: 60 };

/** Estados de pago desde los que se puede ofrecer un enlace de cobro (contrato de `POST /orders/{id}/payment-link`). */
export const PAYABLE_PAYMENT_STATUSES: readonly PaymentStatus[] = ['pending', 'authorized', 'failed', 'expired'];
/** Un pedido en estos estados ya no admite cobro, sea cual sea su estado de pago. */
const CLOSED_ORDER_STATUSES: readonly OrderView['orderStatus'][] = ['cancelled', 'returned', 'delivered'];

export type PayableVerdict = 'payable' | 'already_paid' | 'not_eligible';

export const payableVerdict = (order: Pick<OrderView, 'paymentStatus' | 'orderStatus'>): PayableVerdict => {
  if (order.paymentStatus === 'paid') return 'already_paid';
  if (CLOSED_ORDER_STATUSES.includes(order.orderStatus)) return 'not_eligible';
  return PAYABLE_PAYMENT_STATUSES.includes(order.paymentStatus) ? 'payable' : 'not_eligible';
};

// ---------------------------------------------------------------------------
// Llaves de Wompi
// ---------------------------------------------------------------------------

const PUBLIC_KEY = /^pub_(test|prod)_\S+$/;
const PRIVATE_KEY = /^prv_(test|prod)_\S+$/;
/** Los secretos de eventos y de integridad llevan el modo como prefijo (`test_events_…`, `prod_integrity_…`). */
const SECRET_MODE_PREFIX = /^(test|prod)_/;

const modeOfPrefix = (prefix: string): PaymentMode => (prefix === 'prod' ? 'live' : 'test');

/** Modo de la cuenta según su llave pública; `null` si la llave no tiene la forma de Wompi. */
export const modeOfPublicKey = (publicKey: string): PaymentMode | null => {
  const match = PUBLIC_KEY.exec(publicKey);
  return match?.[1] === undefined ? null : modeOfPrefix(match[1]);
};

/**
 * Revisa lo que se puede saber sin llamar a la pasarela: la forma de cada llave y que todas sean del mismo modo (una llave
 * de pruebas con una de producción es un error de pegado). Un secreto sin prefijo de modo se acepta: Wompi es quien decide.
 */
export const checkWompiKeyShapes = (secrets: WompiSecrets): { mode: PaymentMode | null; problems: FieldError[] } => {
  const problems: FieldError[] = [];
  const mode = modeOfPublicKey(secrets.publicKey);
  if (mode === null) {
    problems.push({ field: 'publicKey', error: 'La llave pública debe empezar por pub_test_ o pub_prod_.' });
    return { mode, problems };
  }
  const privateMatch = PRIVATE_KEY.exec(secrets.privateKey);
  if (privateMatch?.[1] === undefined) {
    problems.push({ field: 'privateKey', error: 'La llave privada debe empezar por prv_test_ o prv_prod_.' });
  } else if (modeOfPrefix(privateMatch[1]) !== mode) {
    problems.push({ field: 'privateKey', error: 'La llave privada es de otro modo (pruebas o producción) que la pública.' });
  }
  for (const field of ['eventsSecret', 'integritySecret'] as const) {
    const prefix = SECRET_MODE_PREFIX.exec(secrets[field])?.[1];
    if (prefix !== undefined && modeOfPrefix(prefix) !== mode) {
      problems.push({ field, error: 'Este secreto es de otro modo (pruebas o producción) que la llave pública.' });
    }
  }
  return { mode, problems };
};

export const keyHintOf = (publicKey: string): string => `…${publicKey.slice(-4)}`;

// ---------------------------------------------------------------------------
// Dirección de cobro (Web Checkout) y evento de Wompi
// ---------------------------------------------------------------------------

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

/** `SHA256(referencia + monto en centavos + moneda + vencimiento + secreto de integridad)`, en hexadecimal. */
export const integritySignature = (input: {
  reference: string;
  amountCents: number;
  currency: string;
  expirationTime: string;
  integritySecret: string;
}): string => sha256Hex(`${input.reference}${input.amountCents}${input.currency}${input.expirationTime}${input.integritySecret}`);

export interface CheckoutUrlInput {
  checkoutBaseUrl: string;
  publicKey: string;
  integritySecret: string;
  reference: string;
  amountCents: number;
  currency: 'COP';
  expiresAt: Date;
  redirectUrl: string;
}

/** Dirección de pago alojada en Wompi. La firma de integridad impide que se cambie el monto o la referencia. */
export const buildCheckoutUrl = (input: CheckoutUrlInput): string => {
  const expirationTime = input.expiresAt.toISOString();
  const url = new URL(input.checkoutBaseUrl);
  url.searchParams.set('public-key', input.publicKey);
  url.searchParams.set('currency', input.currency);
  url.searchParams.set('amount-in-cents', String(input.amountCents));
  url.searchParams.set('reference', input.reference);
  url.searchParams.set(
    'signature:integrity',
    integritySignature({
      reference: input.reference,
      amountCents: input.amountCents,
      currency: input.currency,
      expirationTime,
      integritySecret: input.integritySecret,
    }),
  );
  url.searchParams.set('redirect-url', input.redirectUrl);
  url.searchParams.set('expiration-time', expirationTime);
  return url.toString();
};

/** Referencia única por intento, legible para quien paga: número de pedido y sufijo aleatorio. */
export const referenceFor = (orderNumber: string, suffix: string): string => `${orderNumber}-${suffix}`;

/** Valor en una ruta con puntos (`transaction.id`) dentro de `data`; `undefined` si no existe o no es un valor simple. */
const valueAt = (data: unknown, path: string): string | undefined => {
  let current: unknown = data;
  for (const key of path.split('.')) {
    if (typeof current !== 'object' || current === null) return undefined;
    current = Reflect.get(current, key);
  }
  return typeof current === 'string' || typeof current === 'number' || typeof current === 'boolean' ? String(current) : undefined;
};

/** Propiedades que la firma del evento debe cubrir: sin ellas no se acepta el evento (la firma no protegería lo que se usa). */
export const REQUIRED_SIGNED_PROPERTIES: readonly string[] = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'];

export interface SignedEvent {
  data: unknown;
  signature: { properties: readonly string[]; checksum: string };
  timestamp: number;
}

const safeEqual = (a: string, b: string): boolean => {
  const left = Buffer.from(a.toLowerCase(), 'utf8');
  const right = Buffer.from(b.toLowerCase(), 'utf8');
  return left.length === right.length && timingSafeEqual(left, right);
};

/**
 * Verifica la firma de un evento: `SHA256(valores de las propiedades firmadas + timestamp + secreto de eventos)`. Si llega la
 * cabecera `X-Event-Checksum` también debe coincidir. Comparación en tiempo constante.
 */
export const verifyEventSignature = (event: SignedEvent, eventsSecret: string, checksumHeader: string | undefined): boolean => {
  const signed = new Set(event.signature.properties);
  if (!REQUIRED_SIGNED_PROPERTIES.every((property) => signed.has(property))) return false;
  const values: string[] = [];
  for (const property of event.signature.properties) {
    const value = valueAt(event.data, property);
    if (value === undefined) return false;
    values.push(value);
  }
  const expected = sha256Hex(`${values.join('')}${event.timestamp}${eventsSecret}`);
  if (!safeEqual(expected, event.signature.checksum)) return false;
  return checksumHeader === undefined || safeEqual(expected, checksumHeader);
};

/** Firma un evento como lo hace Wompi. Solo la usan las pruebas y el servidor simulado. */
export const signEvent = (data: unknown, properties: readonly string[], timestamp: number, eventsSecret: string): string => {
  const values = properties.map((property) => valueAt(data, property) ?? '');
  return sha256Hex(`${values.join('')}${timestamp}${eventsSecret}`);
};

export type EventKind = 'approved' | 'declined' | 'voided' | 'error' | 'pending' | 'unknown';

/** Estados de una transacción de Wompi: PENDING, APPROVED, DECLINED, VOIDED y ERROR. */
export const eventKindOf = (status: string): EventKind => {
  switch (status.toUpperCase()) {
    case 'APPROVED':
      return 'approved';
    case 'DECLINED':
      return 'declined';
    case 'VOIDED':
      return 'voided';
    case 'ERROR':
      return 'error';
    case 'PENDING':
      return 'pending';
    default:
      return 'unknown';
  }
};

export interface EventDecision {
  attemptStatus: AttemptStatus;
  order: PaymentOutcome | null;
}

/**
 * Qué hace un evento con el intento y con el pedido. Lo ya aprobado no lo desaprueba un rechazo tardío y solo se revierte con
 * la anulación de la misma transacción. `null` si el evento no cambia nada.
 */
export const decideEvent = (
  kind: EventKind,
  attempt: { status: AttemptStatus; transactionId: string | null; reference: string },
  transactionId: string,
  at: Date,
): EventDecision | null => {
  switch (kind) {
    case 'approved':
      return { attemptStatus: 'approved', order: { kind: 'paid', reference: attempt.reference, at } };
    case 'declined':
    case 'error':
      if (attempt.status === 'approved') return null;
      return { attemptStatus: kind, order: { kind: 'failed' } };
    case 'voided':
      if (attempt.status === 'approved' && attempt.transactionId === transactionId) {
        return { attemptStatus: 'voided', order: { kind: 'refunded', reference: attempt.reference } };
      }
      if (attempt.status === 'approved') return null;
      return { attemptStatus: 'voided', order: { kind: 'failed' } };
    default:
      return null;
  }
};
