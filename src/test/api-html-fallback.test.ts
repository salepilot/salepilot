// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/shared/api';

/**
 * En una IP LAN por HTTP el Service Worker de MSW no está disponible. Vite responde HTML y el
 * cliente debe resolver la petición con el fallback en memoria (no solo para GET, también para POST).
 */
describe('Fallback de API cuando Vite responde HTML', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('resuelve el login con los mocks en memoria aunque el servidor devuelva el index', async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      // El servidor de desarrollo recibe y consume el cuerpo antes de devolver el index.
      if (input instanceof Request) await input.text();
      return new Response('<!doctype html><div id="root"></div>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    });

    const response = await apiClient.POST('/auth/login', {
      body: { email: 'carlos.mendoza@ejemplo.co', password: 'ClaveActual123' },
    });

    expect(response.error).toBeUndefined();
    expect(response.data?.accessToken).toBe('mock_jwt_token_abc123');
    expect(response.data?.user.email).toBe('carlos.mendoza@ejemplo.co');
  });
});
