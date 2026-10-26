import '@testing-library/jest-dom';
import { beforeAll, afterEach, afterAll } from 'vitest';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';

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

afterEach(() => {
  server.resetHandlers();
  db.reset();
});

afterAll(() => {
  server.close();
});
