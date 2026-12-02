import { describe, expect, it } from 'vitest';
import { PUBLIC_ROUTES_RATE_LIMIT, isPublicRoute } from './publicLimit.js';

describe('techo global de rutas públicas', () => {
  it('cubre la tienda y la landing, no el panel ni los webhooks', () => {
    expect(isPublicRoute('/api/v1/store/products?q=a')).toBe(true);
    expect(isPublicRoute('/api/v1/public/landing')).toBe(true);
    expect(isPublicRoute('/api/v1/orders')).toBe(false);
    expect(isPublicRoute('/api/v1/auth/login')).toBe(false);
    expect(isPublicRoute('/api/v1/webhooks/wompi')).toBe(false);
  });

  it('es un techo por minuto mayor que los límites de cada acción', () => {
    expect(PUBLIC_ROUTES_RATE_LIMIT.windowSeconds).toBe(60);
    expect(PUBLIC_ROUTES_RATE_LIMIT.limit).toBeGreaterThan(60);
  });
});
