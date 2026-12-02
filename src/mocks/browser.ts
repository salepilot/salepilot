import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { BROWSER_LATENCY_MS, getDevStateSnapshot, updateDevState } from './devState';
import { isDevelopmentMode } from '@/shared/config/env';
import { readQueryFlags } from './panel/queryFlags';
import { applyStoreSnapshot } from './panel/storeSnapshot';

export const worker = setupWorker(...handlers);

let startWorkerPromise: Promise<ServiceWorkerRegistration | undefined> | null = null;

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
        // Los escenarios del mock entran solo por la URL (`?mock=`); no hay panel de escenarios ni se guardan en el navegador.
        const fromUrl = readQueryFlags(search, getDevStateSnapshot());
        if (Object.keys(fromUrl).length > 0) updateDevState(fromUrl);
        // La tienda abre en otro host con su propia base simulada: recibe lo que el panel ya publicó por el fragmento.
        applyStoreSnapshot(hash);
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

