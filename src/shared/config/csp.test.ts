import { describe, expect, it } from 'vitest';
import { parseMediaOrigin, withMediaOrigin } from './csp';

const POLICY = "default-src 'self'; img-src 'self' data: blob:; media-src 'self'; connect-src 'self'";

describe('origen de medios en la CSP', () => {
  it('acepta solo un origen https y descarta rutas', () => {
    expect(parseMediaOrigin('https://cdn.ejemplo.co/imagenes/')).toBe('https://cdn.ejemplo.co');
    expect(parseMediaOrigin('http://cdn.ejemplo.co')).toBeNull();
    expect(parseMediaOrigin('https://user:pass@cdn.ejemplo.co')).toBeNull();
    expect(parseMediaOrigin('no es una url')).toBeNull();
    expect(parseMediaOrigin('')).toBeNull();
    expect(parseMediaOrigin(undefined)).toBeNull();
  });

  it('suma el origen a img-src y media-src sin tocar connect-src', () => {
    const result = withMediaOrigin(POLICY, 'https://cdn.ejemplo.co');
    expect(result).toContain("img-src 'self' data: blob: https://cdn.ejemplo.co");
    expect(result).toContain("media-src 'self' https://cdn.ejemplo.co");
    expect(result).toContain("connect-src 'self'");
    expect(result).not.toContain("connect-src 'self' https://cdn");
  });

  it('sin origen válido la política queda igual', () => {
    expect(withMediaOrigin(POLICY, null)).toBe(POLICY);
  });
});
