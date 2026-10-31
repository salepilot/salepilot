// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';

const goToThisApp = vi.hoisted(() => vi.fn());

vi.mock('@/shared/navigation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/navigation')>();
  return { ...actual, goToThisApp };
});

import { startGoogleAuth } from '@/features/auth/model/google';

/**
 * En una IP LAN por HTTP el navegador no registra el Service Worker de MSW. Vite responde HTML
 * y el inicio de Google debe caer al fallback en memoria, no a la pantalla de error.
 */
describe('Acceso con Google en una IP LAN sin Service Worker', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    goToThisApp.mockReset();
  });

  it('usa el fallback en memoria cuando el servidor devuelve HTML', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('<!doctype html><div id="root"></div>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      }),
    );

    startGoogleAuth('login');

    await waitFor(() => expect(goToThisApp).toHaveBeenCalled());
    expect(goToThisApp).toHaveBeenCalledWith('/acceso/retorno?status=ok&reason=login');
  });
});
