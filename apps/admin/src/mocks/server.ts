import { setupServer } from 'msw/node';
import { adminHandlers } from './adminHandlers';
import { platformHandlers } from './platformHandlers';
import { cpHandlers } from './cpHandlers';
import { metricsHandlers } from './metricsHandlers';
import { tenantsHandlers } from './tenantsHandlers';

/** Servidor MSW de Node para las pruebas de apps/admin. */
export const server = setupServer(...cpHandlers, ...metricsHandlers, ...tenantsHandlers, ...adminHandlers, ...platformHandlers);
