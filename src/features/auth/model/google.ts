import { getBaseUrl } from '@/shared/api/client';
import { env } from '@/shared/config/env';

export type GoogleIntent = 'login' | 'signup';

/** Bandera de entorno: sin ella el botón de Google no se muestra. */
export const isGoogleAuthEnabled = (): boolean => env.VITE_AUTH_GOOGLE_ENABLED;

/**
 * Inicia OAuth con Google. Es una navegación completa: el servidor redirige a Google y,
 * al volver, a /acceso/retorno. Nunca viajan tokens por la URL.
 */
export const startGoogleAuth = (intent: GoogleIntent): void => {
  window.location.assign(`${getBaseUrl()}/auth/google/start?intent=${intent}`);
};
