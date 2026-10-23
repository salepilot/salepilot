// @ts-nocheck
import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);

export async function startMockWorker(): Promise<void> {
  if (typeof window === 'undefined') return;

  await worker.start({
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  });
}
