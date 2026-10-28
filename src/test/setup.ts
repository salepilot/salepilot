import { beforeAll, afterEach, afterAll, expect } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
import { toHaveNoViolations } from 'jest-axe';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';

expect.extend(toHaveNoViolations);

// Las pantallas cargan con React.lazy y MSW; con varios workers en paralelo 1 s se queda corto.
configure({ asyncUtilTimeout: 5000 });

beforeAll(() => {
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
});

afterAll(() => {
  server.close();
});

