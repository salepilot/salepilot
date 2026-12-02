import '@salepilot/ui/icons/admin';
import '@salepilot/ui/icons/ui';
import { afterAll, afterEach, beforeAll } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { server } from '@/mocks/server';
import { setScenarios } from '@/mocks/scenarios';
import { resetAdminDb } from '@/mocks/adminDb';
import { resetPlatformDb } from '@/mocks/platformDb';
import { resetIdempotencyMemory as resetAdminIdempotency } from '@/mocks/mockKit';
import { resetTenantsDb } from '@/mocks/tenantsDb';
import { resetIdempotencyMemory } from '@/mocks/tenantsHandlers';
import { setAccessToken } from '@/shared/api';

/** jsdom no implementa ResizeObserver: sin él las gráficas no miden su ancho y no dibujan (la alternativa de tabla y el resumen sí se prueban). */
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
globalThis.ResizeObserver = ResizeObserverStub;

beforeAll(() => {
  // jsdom no implementa el diálogo modal nativo.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  server.listen({ onUnhandledFrame: 'error' });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetTenantsDb();
  resetIdempotencyMemory();
  resetAdminIdempotency();
  resetAdminDb();
  resetPlatformDb();
  setScenarios(null);
  setAccessToken(null);
  document.cookie = 'cp_refresh_mock=; path=/; max-age=0';
  document.documentElement.className = '';
});

afterAll(() => server.close());
