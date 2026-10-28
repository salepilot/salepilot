import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);

let startWorkerPromise: Promise<ServiceWorkerRegistration | undefined> | null = null;

export async function startMockWorker() {
  if (startWorkerPromise) {
    return startWorkerPromise;
  }
  startWorkerPromise = worker.start({ onUnhandledFrame: 'bypass' });
  return startWorkerPromise;
}
