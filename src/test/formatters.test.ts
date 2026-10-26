import { describe, it, expect } from 'vitest';
import { 
  formatCurrencyCOP, 
  formatDateTime, 
  formatPlural, 
  formatRelativeTime 
} from '@/shared/i18n/formatters';

describe('ES-CO Intl Formatters', () => {
  it('formats currency in COP without decimals', () => {
    const formatted = formatCurrencyCOP(1245000);
    // Should include dots as thousand separators and NO decimals
    expect(formatted).toMatch(/\$?\s?1\.245\.000/);
    expect(formatted).not.toContain(',00');
  });

  it('formats date and time in America/Bogota timezone', () => {
    // 2026-10-26T15:00:00Z is 10:00 AM in Bogota (-5)
    const date = new Date('2026-10-26T15:00:00Z');
    const formatted = formatDateTime(date);
    expect(formatted).toContain('10:00');
    expect(formatted).toContain('2026');
  });

  it('handles pluralization correctly in es-CO', () => {
    expect(formatPlural(1, 'mensaje', 'mensajes')).toBe('1 mensaje');
    expect(formatPlural(2, 'mensaje', 'mensajes')).toBe('2 mensajes');
    expect(formatPlural(0, 'mensaje', 'mensajes')).toBe('0 mensajes');
  });

  it('formats relative time correctly', () => {
    const now = new Date();
    const fiveMinsAgo = new Date(now.getTime() - 5 * 60 * 1000);
    expect(formatRelativeTime(fiveMinsAgo)).toContain('5');
    expect(formatRelativeTime(fiveMinsAgo)).toMatch(/min|minutos/);
  });
});
