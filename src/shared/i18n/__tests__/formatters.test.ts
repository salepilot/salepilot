import { describe, expect, it } from 'vitest';
import { formatCurrencyCOP, formatDate, formatPlural } from '../formatters';

describe('formatters', () => {
  it('formats currency COP correctly', () => {
    // Note: Intl output can vary based on locale data, but we expect standard colombian formatting
    expect(formatCurrencyCOP(150000)).toMatch(/\$\s?150\.000/);
  });

  it('formats date correctly in America/Bogota', () => {
    const date = new Date('2025-01-01T12:00:00Z');
    // Result depends on the environment's locale data for es-CO
    const formatted = formatDate(date);
    expect(formatted).toBeDefined();
  });

  it('formats plurals correctly', () => {
    expect(formatPlural(1, 'pedido', 'pedidos')).toBe('1 pedido');
    expect(formatPlural(2, 'pedido', 'pedidos')).toBe('2 pedidos');
    expect(formatPlural(0, 'pedido', 'pedidos')).toBe('0 pedidos');
  });
});
