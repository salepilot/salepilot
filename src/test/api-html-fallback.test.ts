// @vitest-environment jsdom

import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '@/mocks/server';

/**
 * Los mocks en memoria atienden la petición solo en desarrollo y solo cuando el servidor de Vite respondió HTML
 * (o un 404 sin JSON), p. ej. en una IP LAN por HTTP, donde no hay Service Worker. Un fallo de red nunca se
 * esconde con los mocks: llega a la pantalla como «sin conexión», también en desarrollo y en pruebas.
 */
const LOGIN_BODY = { email: 'carlos.mendoza@ejemplo.co', password: 'ClaveActual123' } as const;
const HTML_PAGE = '<!doctype html><div id="root"></div>';

/** Carga el cliente de API con el modo de Vite indicado (`isDevelopmentMode` se lee al importar). */
const loadClient = async (mode: 'development' | 'test') => {
  vi.resetModules();
  vi.stubEnv('MODE', mode);
  return import('@/shared/api');
};

describe('apiClient: mocks en memoria y fallos de red', () => {
  // Se captura en cada prueba, ya con el servidor MSW escuchando (se instala en el `beforeAll` del setup).
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    vi.unstubAllEnvs();
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  const serveHtml = (): void => {
    globalThis.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      // El servidor de desarrollo recibe y consume el cuerpo antes de devolver el index.
      if (input instanceof Request) await input.text();
      return new Response(HTML_PAGE, { status: 200, headers: { 'Content-Type': 'text/html' } });
    });
  };

  describe('desarrollo con Vite sirviendo HTML', () => {
    it('resuelve el login con los mocks en memoria aunque el servidor devuelva el index', async () => {
      const { apiClient } = await loadClient('development');
      serveHtml();

      const response = await apiClient.POST('/auth/login', { body: LOGIN_BODY });

      expect(response.error).toBeUndefined();
      expect(response.data?.accessToken).toBe('mock_jwt_token_abc123');
      expect(response.data?.user.email).toBe('carlos.mendoza@ejemplo.co');
    });

    it('un 404 JSON es la respuesta real de la API y no se reemplaza con los mocks', async () => {
      const { apiClient } = await loadClient('development');
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 'not_found', message: 'No existe', requestId: 'req_1' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      const failure = await apiClient.GET('/orders/{id}', { params: { path: { id: 'ord_inexistente' } } }).catch((error: unknown) => error);

      // El `requestId` es el de la respuesta que dio el servidor: no salió de los mocks.
      expect(failure).toMatchObject({ status: 404, code: 'not_found', requestId: 'req_1' });
    });
  });

  describe('fuera de desarrollo (pruebas, staging y producción)', () => {
    it('una página HTML nunca se resuelve con los mocks: falla con html_response_error', async () => {
      const { apiClient, ApiError } = await loadClient('test');
      serveHtml();

      const failure = await apiClient.POST('/auth/login', { body: LOGIN_BODY }).catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(ApiError);
      expect(failure).toMatchObject({ code: 'html_response_error' });
    });
  });

  describe('sin conexión', () => {
    it('un error de red del servidor simulado (HttpResponse.error) se propaga y no lo esconden los mocks', async () => {
      server.use(http.post('*/api/v1/auth/login', () => HttpResponse.error()));
      const { apiClient } = await loadClient('test');

      const failure = await apiClient.POST('/auth/login', { body: LOGIN_BODY }).catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(TypeError);
    });

    it('también en desarrollo: sin red no hay sesión de mentira', async () => {
      server.use(http.post('*/api/v1/auth/login', () => HttpResponse.error()));
      const { apiClient } = await loadClient('development');

      const outcome = await apiClient.POST('/auth/login', { body: LOGIN_BODY }).then(
        (response) => response,
        (error: unknown) => error,
      );

      expect(outcome).toBeInstanceOf(TypeError);
    });

    it('con fetch caído (TypeError) en desarrollo la petición falla, no responde con datos de ejemplo', async () => {
      const { apiClient } = await loadClient('development');
      globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

      await expect(apiClient.POST('/auth/login', { body: LOGIN_BODY })).rejects.toThrow('Failed to fetch');
    });
  });
});
