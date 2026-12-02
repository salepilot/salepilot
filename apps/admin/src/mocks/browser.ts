import { setupWorker } from 'msw/browser';
import { adminHandlers } from './adminHandlers';
import { platformHandlers } from './platformHandlers';
import { cpHandlers } from './cpHandlers';
import { metricsHandlers } from './metricsHandlers';
import { setScenarios } from './scenarios';
import { tenantsHandlers } from './tenantsHandlers';

export const worker = setupWorker(...cpHandlers, ...metricsHandlers, ...tenantsHandlers, ...adminHandlers, ...platformHandlers);

/** Arranca los mocks. Solo se importa desde `main.tsx` con `import.meta.env.DEV`: no existe en producción. */
export const startMockWorker = async (): Promise<void> => {
  setScenarios(new URLSearchParams(window.location.search).get('mock'));
  await worker.start({ onUnhandledFrame: 'bypass', quiet: true, serviceWorker: { url: '/mockServiceWorker.js' } });
};
