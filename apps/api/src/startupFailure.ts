import { ConfigError } from './config/env.js';

const SAFE_TOKEN = /^[A-Za-z0-9_.-]{1,64}$/;

const safeToken = (value: unknown): string | null => (typeof value === 'string' && SAFE_TOKEN.test(value) ? value : null);

/**
 * Texto que se escribe cuando el API no arranca. Un error de configuración ya nombra solo variables (nunca valores).
 * Cualquier otro error muestra únicamente `name` y `code`: el mensaje puede traer hosts, usuarios o URIs de conexión.
 */
export const describeStartupFailure = (error: unknown): string => {
  if (error instanceof ConfigError) return error.message;
  const name = error instanceof Error ? safeToken(error.name) : null;
  const code = typeof error === 'object' && error !== null && 'code' in error ? safeToken(String(error.code)) : null;
  const detail = [name === null ? null : `name=${name}`, code === null ? null : `code=${code}`].filter((part) => part !== null).join(' ');
  return detail === '' ? 'No se pudo iniciar el servidor.' : `No se pudo iniciar el servidor. ${detail}`;
};
