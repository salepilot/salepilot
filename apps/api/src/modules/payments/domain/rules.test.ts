import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildCheckoutUrl, checkWompiKeyShapes, cleanRefundReason, decideEvent, integritySignature, isValidIdempotencyKey, payableVerdict, signEvent, verifyEventSignature } from './rules.js';

const KEYS = { publicKey: 'pub_test_abc', privateKey: 'prv_test_abc', eventsSecret: 'test_events_x', integritySecret: 'test_integrity_x' };

describe('llaves de Wompi', () => {
  it('acepta cuatro llaves del mismo modo', () => {
    expect(checkWompiKeyShapes(KEYS)).toEqual({ mode: 'test', problems: [] });
    expect(checkWompiKeyShapes({ ...KEYS, publicKey: 'pub_prod_abc', privateKey: 'prv_prod_abc', eventsSecret: 'prod_events_x', integritySecret: 'prod_integrity_x' }).mode).toBe('live');
  });

  it('rechaza la forma incorrecta de cada llave, con el campo', () => {
    expect(checkWompiKeyShapes({ ...KEYS, publicKey: 'abc' }).problems.map((p) => p.field)).toEqual(['publicKey']);
    expect(checkWompiKeyShapes({ ...KEYS, privateKey: 'abc' }).problems.map((p) => p.field)).toEqual(['privateKey']);
  });

  it('rechaza modos mezclados', () => {
    const mixed = checkWompiKeyShapes({ ...KEYS, privateKey: 'prv_prod_abc', eventsSecret: 'prod_events_x' });
    expect(mixed.problems.map((p) => p.field)).toEqual(['privateKey', 'eventsSecret']);
  });
});

describe('firma de integridad del enlace', () => {
  it('es SHA256(referencia + centavos + moneda + vencimiento + secreto)', () => {
    const expected = createHash('sha256').update('PED-1-aa199000000COP2026-01-01T00:00:00.000Zsecreto').digest('hex');
    expect(integritySignature({ reference: 'PED-1-aa', amountCents: 199_000_000, currency: 'COP', expirationTime: '2026-01-01T00:00:00.000Z', integritySecret: 'secreto' })).toBe(expected);
  });

  it('la dirección lleva el monto en centavos y la misma firma, sin datos personales', () => {
    const expiresAt = new Date('2026-01-01T00:00:00.000Z');
    const url = new URL(
      buildCheckoutUrl({ checkoutBaseUrl: 'https://checkout.wompi.co/p/', publicKey: 'pub_test_abc', integritySecret: 'secreto', reference: 'PED-1-aa', amountCents: 19_900_000, currency: 'COP', expiresAt, redirectUrl: 'https://tienda.test/order/ord_1' }),
    );
    expect(url.searchParams.get('amount-in-cents')).toBe('19900000');
    expect(url.searchParams.get('signature:integrity')).toBe(integritySignature({ reference: 'PED-1-aa', amountCents: 19_900_000, currency: 'COP', expirationTime: expiresAt.toISOString(), integritySecret: 'secreto' }));
    expect([...url.searchParams.keys()].sort()).toEqual(['amount-in-cents', 'currency', 'expiration-time', 'public-key', 'redirect-url', 'reference', 'signature:integrity']);
  });
});

describe('firma de eventos', () => {
  const data = { transaction: { id: 't1', status: 'APPROVED', amount_in_cents: 100 } };
  const properties = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'];
  const event = (checksum: string) => ({ data, signature: { properties, checksum }, timestamp: 1700000000 });

  it('acepta la firma correcta y rechaza otra', () => {
    const checksum = signEvent(data, properties, 1700000000, 'secreto');
    expect(verifyEventSignature(event(checksum), 'secreto', undefined)).toBe(true);
    expect(verifyEventSignature(event(checksum), 'otro-secreto', undefined)).toBe(false);
    expect(verifyEventSignature(event('0'.repeat(64)), 'secreto', undefined)).toBe(false);
  });

  it('exige que la firma cubra id, estado y monto', () => {
    const partial = ['transaction.id', 'transaction.status'];
    const checksum = signEvent(data, partial, 1700000000, 'secreto');
    expect(verifyEventSignature({ data, signature: { properties: partial, checksum }, timestamp: 1700000000 }, 'secreto', undefined)).toBe(false);
  });

  it('si llega la cabecera de checksum también debe coincidir', () => {
    const checksum = signEvent(data, properties, 1700000000, 'secreto');
    expect(verifyEventSignature(event(checksum), 'secreto', checksum)).toBe(true);
    expect(verifyEventSignature(event(checksum), 'secreto', 'f'.repeat(64))).toBe(false);
  });
});

describe('decisión de un evento', () => {
  const at = new Date();
  const approved = { status: 'approved' as const, transactionId: 't1', reference: 'r1' };
  const pending = { status: 'pending' as const, transactionId: null, reference: 'r1' };

  it('un rechazo tardío no desaprueba un pago', () => {
    expect(decideEvent('declined', approved, 't2', at)).toBeNull();
    expect(decideEvent('error', approved, 't2', at)).toBeNull();
  });

  it('un rechazo de un intento pendiente lo deja fallido', () => {
    expect(decideEvent('declined', pending, 't2', at)?.order).toEqual({ kind: 'failed' });
  });

  it('solo la anulación de la misma transacción revierte el pago', () => {
    expect(decideEvent('voided', approved, 't1', at)?.order?.kind).toBe('refunded');
    expect(decideEvent('voided', approved, 'otra', at)).toBeNull();
  });

  it('PENDING no cambia nada', () => {
    expect(decideEvent('pending', pending, 't1', at)).toBeNull();
  });
});

describe('elegibilidad, motivo y clave de idempotencia', () => {
  it('pagado, cancelado o contra entrega no admiten enlace', () => {
    expect(payableVerdict({ paymentStatus: 'pending', orderStatus: 'pending_confirmation' })).toBe('payable');
    expect(payableVerdict({ paymentStatus: 'paid', orderStatus: 'confirmed' })).toBe('already_paid');
    expect(payableVerdict({ paymentStatus: 'pending', orderStatus: 'cancelled' })).toBe('not_eligible');
    expect(payableVerdict({ paymentStatus: 'pay_on_delivery', orderStatus: 'confirmed' })).toBe('not_eligible');
  });

  it('el motivo lleva de 3 a 200 caracteres sin control', () => {
    expect(cleanRefundReason('  Producto dañado ')).toBe('Producto dañado');
    expect(cleanRefundReason('ab')).toBeNull();
    expect(cleanRefundReason('x'.repeat(201))).toBeNull();
    expect(cleanRefundReason('uno\u0000dos')).toBeNull();
  });

  it('la clave de idempotencia lleva de 8 a 200 caracteres simples', () => {
    expect(isValidIdempotencyKey('abcdefgh')).toBe(true);
    expect(isValidIdempotencyKey('corta')).toBe(false);
    expect(isValidIdempotencyKey('con espacios aquí')).toBe(false);
  });
});
