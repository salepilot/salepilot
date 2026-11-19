import { setupServer } from 'msw/node';
import { cpHandlers } from './cpHandlers';

/** Servidor MSW de Node para las pruebas de apps/admin. */
export const server = setupServer(...cpHandlers);
