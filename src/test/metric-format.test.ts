import { describe, expect, it } from 'vitest';
import { toMetricCurrency, toMetricNumber } from '@/shared/i18n';

/** Normaliza el espacio duro que usa Intl entre la cifra y el sufijo compacto. */
const readable = (value: string): string => value.replace(/\u00a0/g, ' ');

describe('Formato de métricas para tarjetas', () => {
  it('abrevia números desde el millón y conserva el valor exacto', () => {
    const belowThreshold = toMetricNumber(999_999);
    expect(belowThreshold.compact).toBe(false);
    expect(belowThreshold.display).toBe('999.999');
    expect(belowThreshold.exactFull).toBe('999.999');

    const million = toMetricNumber(4_238_000);
    expect(million.compact).toBe(true);
    expect(readable(million.display)).toBe('4,2 M');
    expect(million.exact).toBe('4.238.000');
    expect(million.exactFull).toBe('4.238.000');
  });

  it('separa el símbolo de moneda de la cifra y expone el valor exacto', () => {
    const currency = toMetricCurrency(4_238_000);
    expect(currency.compact).toBe(true);
    expect(currency.symbol).toBe('$');
    expect(readable(currency.display)).toBe('4,2 M');
    expect(currency.exactFull).toBe('$ 4.238.000');
  });

  it('mantiene el formato completo por debajo del umbral', () => {
    const small = toMetricCurrency(423_800);
    expect(small.compact).toBe(false);
    expect(small.display).toBe('423.800');
    expect(small.symbol).toBe('$');
    expect(small.exactFull).toBe('$ 423.800');
  });

  it('acorta también las cifras de mil millones en adelante', () => {
    expect(readable(toMetricNumber(1_234_567_890).display)).toBe('1230 M');
    expect(readable(toMetricNumber(1_234_567_890_123).display)).toBe('1,23 B');
  });
});
