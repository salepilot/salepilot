import { setupWorker } from 'msw/browser';
import { cpHandlers } from './cpHandlers';
import { metricsHandlers } from './metricsHandlers';
import { setScenarios } from './scenarios';

export const worker = setupWorker(...cpHandlers, ...metricsHandlers);

/** Arranca los mocks. Solo se importa desde `main.tsx` con `import.meta.env.DEV`: no existe en producción. */
export const startMockWorker = async (): Promise<void> => {
  setScenarios(new URLSearchParams(window.location.search).get('mock'));
  await worker.start({ onUnhandledFrame: 'bypass', quiet: true, serviceWorker: { url: '/mockServiceWorker.js' } });
};
