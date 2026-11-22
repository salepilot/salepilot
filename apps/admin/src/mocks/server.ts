import { setupServer } from 'msw/node';
import { cpHandlers } from './cpHandlers';
import { metricsHandlers } from './metricsHandlers';
import { auditHandlers } from './auditHandlers';
import { designHandlers } from './designHandlers';
import { flagsHandlers } from './flagsHandlers';
import { plansHandlers } from './plansHandlers';
import { sandboxHandlers } from './sandboxHandlers';
import { usersHandlers } from './usersHandlers';
import { tenantsHandlers } from './tenantsHandlers';

/** Servidor MSW de Node para las pruebas de apps/admin. */
export const server = setupServer(...cpHandlers, ...metricsHandlers, ...tenantsHandlers, ...plansHandlers, ...flagsHandlers, ...usersHandlers, ...auditHandlers, ...sandboxHandlers, ...designHandlers);
