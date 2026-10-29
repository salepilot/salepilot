import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { BROWSER_LATENCY_MS, updateDevState } from './devState';
import { isDevelopmentMode } from '@/shared/config/env';
import { startScenarioPersistence } from './panel/persistence';
import {
  recordRequestEnd,
  recordRequestException,
  recordRequestStart,
  recordRequestUnhandled,
} from './panel/requestLog';

export const worker = setupWorker(...handlers);

let startWorkerPromise: Promise<ServiceWorkerRegistration | undefined> | null = null;

/** Escucha el ciclo de vida de MSW para el registro de peticiones del panel (solo desarrollo). */
const attachRequestLog = (): void => {
  worker.events.on('request:start', ({ request, requestId }) => {
    recordRequestStart(requestId, request);
  });
  worker.events.on('response:mocked', ({ request, response, requestId }) => {
    void recordRequestEnd(requestId, request, response, 'mocked');
  });
  worker.events.on('response:bypass', ({ request, response, requestId }) => {
    void recordRequestEnd(requestId, request, response, 'bypass');
  });
  worker.events.on('request:unhandled', ({ request, requestId }) => {
    recordRequestUnhandled(requestId, request);
  });
  worker.events.on('unhandledException', ({ request, requestId, error }) => {
    recordRequestException(requestId, request, error);
  });
};

export async function startMockWorker() {
  if (startWorkerPromise) {
    return startWorkerPromise;
  }
  // En el navegador una tienda en borrador no se puede visitar (se prueba con el interruptor del panel o ?mock=storevisible).
  updateDevState({ latencyMs: BROWSER_LATENCY_MS, storeVisibleOverride: false });
  if (isDevelopmentMode) {
    // Solo pnpm dev: restaura los escenarios de esta pestaña, registra la red y muestra el panel de control.
    startScenarioPersistence(window.location.search);
    attachRequestLog();
    void import('./panel/mount').then(({ mountDevPanel }) => mountDevPanel());
  }
  startWorkerPromise = worker.start({ onUnhandledFrame: 'bypass' });
  return startWorkerPromise;
}
