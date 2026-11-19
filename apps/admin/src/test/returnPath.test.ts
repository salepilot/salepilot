import { describe, expect, it } from 'vitest';
import { safeReturnPath } from '@/features/auth/lib/returnPath';

describe('safeReturnPath', () => {
  it('acepta rutas internas con búsqueda y fragmento', () => {
    expect(safeReturnPath('/negocios?q=a#x')).toBe('/negocios?q=a#x');
    expect(safeReturnPath('/panel')).toBe('/panel');
  });

  it.each([
    ['//otro-host.example'],
    ['https://otro-host.example'],
    ['mailto:alguien@example.com'],
    ['/\\otro-host.example'],
    ['/ok\nx'],
    ['negocios'],
    [''],
    ['/acceso'],
    ['/acceso?volver=/panel'],
  ])('descarta %j', (raw) => {
    expect(safeReturnPath(raw)).toBeNull();
  });

  it('descarta null, undefined y rutas demasiado largas', () => {
    expect(safeReturnPath(null)).toBeNull();
    expect(safeReturnPath(undefined)).toBeNull();
    expect(safeReturnPath(`/${'a'.repeat(600)}`)).toBeNull();
  });
});
