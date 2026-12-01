import '@salepilot/ui/icons/panel';
import { beforeAll, afterEach, afterAll, expect, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
import { toHaveNoViolations } from 'jest-axe';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { resetAuthMock, resetTenantMock } from '@/mocks/authHandlers';

expect.extend(toHaveNoViolations);

// jsdom no tiene service workers: las pruebas interceptan la red con el servidor MSW de Node (@/mocks/server).
// El arranque real del worker se prueba aparte en query-provider.test.tsx.
vi.mock('@/mocks/browser', () => ({
  worker: {},
  startMockWorker: vi.fn().mockResolvedValue(undefined),
}));

// Las pantallas cargan con React.lazy y MSW; con varios workers en paralelo 1 s se queda corto.
configure({ asyncUtilTimeout: 5000 });

beforeAll(() => {
  // jsdom no implementa Element.scrollTo (lo usan los chats con desplazamiento automático).
  if (typeof Element !== 'undefined' && typeof Element.prototype.scrollTo !== 'function') {
    Element.prototype.scrollTo = () => undefined;
  }
  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.removeAttribute('open');
    };
  }
  server.listen();
});

import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
  server.resetHandlers();
  db.reset();
  resetAuthMock();
  resetTenantMock();
});

afterAll(() => {
  server.close();
});
