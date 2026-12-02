import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Primitivas de Wompi compartidas por los pagos de la tienda (cada negocio con su cuenta) y por las suscripciones (la cuenta de
 * la plataforma): firma de integridad del enlace de cobro, firma de eventos y estados de una transacción. Son funciones puras.
 */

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
