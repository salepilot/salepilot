import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { BROWSER_LATENCY_MS, updateDevState } from './devState';
import { isDevelopmentMode } from '@/shared/config/env';
import { startScenarioPersistence } from './panel/persistence';
import { applyStoreSnapshot } from './panel/storeSnapshot';
import { shouldMountDevPanel } from './panel/mountPolicy';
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

export async function startMockWorker(): Promise<ServiceWorkerRegistration | undefined> {
  if (startWorkerPromise) {
    return startWorkerPromise;
  }

  try {
    // En el navegador una tienda en borrador no se puede visitar (se prueba con el interruptor del panel o ?mock=storevisible).
    updateDevState({ latencyMs: BROWSER_LATENCY_MS, storeVisibleOverride: false });

    if (isDevelopmentMode) {
      try {
        const search = typeof window !== 'undefined' && window.location ? window.location.search : '';
        const hash = typeof window !== 'undefined' && window.location ? window.location.hash : '';
        startScenarioPersistence(search);
        // La tienda abre en otro host con su propia base simulada: recibe lo que el panel ya publicó por el fragmento.
        applyStoreSnapshot(hash);
        attachRequestLog();
        if (shouldMountDevPanel(window.location.hostname, window.location.pathname)) {
          void import('./panel/mount')
            .then(({ mountDevPanel }) => mountDevPanel())
            .catch(() => undefined);
        }
      } catch {
        // En entornos aislados o iframes sandboxed, permitimos que continúe sin persistencia en storage.
      }
    }

    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      startWorkerPromise = Promise.resolve(undefined);
      return undefined;
    }

    // Si ya está activo o en transición (readyState !== 0 en MSW), evitamos llamada redundante que lanza InvariantError.
    if (typeof worker.readyState === 'number' && worker.readyState !== 0) {
      startWorkerPromise = Promise.resolve(undefined);
      return undefined;
    }

    const startWorkerInternal = async (): Promise<ServiceWorkerRegistration | undefined> => {
      try {
        const registration = await worker.start({
          onUnhandledFrame: 'bypass',
          serviceWorker: {
            url: '/mockServiceWorker.js',
          },
        });
        return registration;
      } catch {
        // En iframes restringidos, cross-origin o sandboxes donde el registro de Service Worker no esté permitido,
        // devolvemos undefined para que fallbackMockFetch atienda las peticiones en memoria.
        return undefined;
      }
    };

    // Temporizador de seguridad: si el registro del SW se queda colgado en un iframe, no bloqueamos la app.
    const timeoutPromise = new Promise<undefined>((resolve) => {
      setTimeout(() => resolve(undefined), 2000);
    });

    startWorkerPromise = Promise.race([startWorkerInternal(), timeoutPromise]).catch(() => undefined);
    return await startWorkerPromise;
  } catch {
    startWorkerPromise = Promise.resolve(undefined);
    return undefined;
  }
}

