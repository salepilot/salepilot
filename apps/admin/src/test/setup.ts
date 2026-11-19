import { afterAll, afterEach, beforeAll } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { server } from '@/mocks/server';
import { setScenarios } from '@/mocks/scenarios';
import { setAccessToken } from '@/shared/api';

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
  setScenarios(null);
  setAccessToken(null);
  document.cookie = 'cp_refresh_mock=; path=/; max-age=0';
  document.documentElement.className = '';
});

afterAll(() => server.close());
