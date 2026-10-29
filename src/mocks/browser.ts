import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { BROWSER_LATENCY_MS, updateDevState } from './devState';
import { isDevelopmentMode } from '@/shared/config/env';
import { startScenarioPersistence } from './panel/persistence';

export const worker = setupWorker(...handlers);

let startWorkerPromise: Promise<ServiceWorkerRegistration | undefined> | null = null;

export async function startMockWorker() {
  if (startWorkerPromise) {
    return startWorkerPromise;
  }
  // En el navegador una tienda en borrador no se puede visitar (se prueba con el interruptor del panel o ?mock=storevisible).
  updateDevState({ latencyMs: BROWSER_LATENCY_MS, storeVisibleOverride: false });
  if (isDevelopmentMode) {
    // Solo pnpm dev: restaura los escenarios de esta pestaña y muestra el panel de control.
    startScenarioPersistence(window.location.search);
    void import('./panel/mount').then(({ mountDevPanel }) => mountDevPanel());
  }
  startWorkerPromise = worker.start({ onUnhandledFrame: 'bypass' });
  return startWorkerPromise;
}
