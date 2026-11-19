// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';

const goToThisApp = vi.hoisted(() => vi.fn());

vi.mock('@/shared/navigation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/navigation')>();
  return { ...actual, goToThisApp };
});

/** `isDevelopmentMode` se lee al importar: cada prueba carga el inicio de Google con el modo de Vite que necesita. */
const loadGoogle = async (mode: 'development' | 'test') => {
  vi.resetModules();
  vi.stubEnv('MODE', mode);
  return import('@/features/auth/model/google');
};

const FAILED_RETURN = '/acceso/retorno?status=error&reason=oauth_failed';

/**
 * En una IP LAN por HTTP el navegador no registra el Service Worker de MSW. Con el servidor de desarrollo sirviendo
 * HTML, el inicio de Google cae al fallback en memoria; un fallo de red nunca se esconde con los mocks.
 */
describe('Acceso con Google en una IP LAN sin Service Worker', () => {
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    goToThisApp.mockReset();
    vi.unstubAllEnvs();
  });

  const html = (): Response => new Response('<!doctype html><div id="root"></div>', { status: 200, headers: { 'Content-Type': 'text/html' } });

  it('en desarrollo usa el fallback en memoria cuando el servidor devuelve HTML', async () => {
    const { startGoogleAuth } = await loadGoogle('development');
    globalThis.fetch = vi.fn().mockResolvedValue(html());

    startGoogleAuth('login');

    await waitFor(() => expect(goToThisApp).toHaveBeenCalled());
    expect(goToThisApp).toHaveBeenCalledWith('/acceso/retorno?status=ok&reason=login');
  });

  it('en desarrollo, con la red caída, vuelve con el error y no con una sesión de ejemplo', async () => {
    const { startGoogleAuth } = await loadGoogle('development');
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    startGoogleAuth('login');

    await waitFor(() => expect(goToThisApp).toHaveBeenCalled());
    expect(goToThisApp).toHaveBeenCalledWith(FAILED_RETURN);
  });

  it('fuera de desarrollo el HTML tampoco se resuelve con los mocks', async () => {
    const { startGoogleAuth } = await loadGoogle('test');
    globalThis.fetch = vi.fn().mockResolvedValue(html());

    startGoogleAuth('login');

    await waitFor(() => expect(goToThisApp).toHaveBeenCalled());
    expect(goToThisApp).toHaveBeenCalledWith(FAILED_RETURN);
  });
});
