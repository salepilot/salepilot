import { describe, expect, it } from 'vitest';
import { copToCents } from './money.js';

describe('copToCents (la unidad del dinero hacia la pasarela)', () => {
  it('convierte pesos enteros a centavos', () => {
    expect(copToCents(199_000)).toBe(19_900_000);
    expect(copToCents(1)).toBe(100);
    expect(copToCents(0)).toBe(0);
  });

  it('acepta justo el tope de 10.000 millones', () => {
    expect(copToCents(10_000_000_000)).toBe(1_000_000_000_000);
  });

  it('rechaza montos mayores al tope', () => {
    expect(() => copToCents(10_000_000_001)).toThrow(RangeError);
  });

  it('rechaza negativos', () => {
    expect(() => copToCents(-1)).toThrow(RangeError);
  });

  it('rechaza decimales y valores que no son números enteros', () => {
    expect(() => copToCents(1999.5)).toThrow(RangeError);
    expect(() => copToCents(Number.NaN)).toThrow(RangeError);
    expect(() => copToCents(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
