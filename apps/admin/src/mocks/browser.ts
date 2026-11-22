import { setupWorker } from 'msw/browser';
import { cpHandlers } from './cpHandlers';
import { metricsHandlers } from './metricsHandlers';
import { setScenarios } from './scenarios';
import { auditHandlers } from './auditHandlers';
import { designHandlers } from './designHandlers';
import { flagsHandlers } from './flagsHandlers';
import { plansHandlers } from './plansHandlers';
import { sandboxHandlers } from './sandboxHandlers';
import { usersHandlers } from './usersHandlers';
import { tenantsHandlers } from './tenantsHandlers';

export const worker = setupWorker(...cpHandlers, ...metricsHandlers, ...tenantsHandlers, ...plansHandlers, ...flagsHandlers, ...usersHandlers, ...auditHandlers, ...sandboxHandlers, ...designHandlers);

/** Arranca los mocks. Solo se importa desde `main.tsx` con `import.meta.env.DEV`: no existe en producción. */
export const startMockWorker = async (): Promise<void> => {
  setScenarios(new URLSearchParams(window.location.search).get('mock'));
  await worker.start({ onUnhandledFrame: 'bypass', quiet: true, serviceWorker: { url: '/mockServiceWorker.js' } });
};
