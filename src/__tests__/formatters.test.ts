import { describe, it, expect } from 'vitest';
import { formatCOP } from '../utils/formatters';

describe('ES-CO Formatters', () => {
  it('formats currency in COP correctly', () => {
    const formatted = formatCOP(1245000);
    expect(formatted).toContain('1.245.000');
  });
});
