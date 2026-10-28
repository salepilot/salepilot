import { getBaseUrl } from '@/shared/api/client';
import { env } from '@/shared/config/env';
import { PROVIDER_URL_PROTOCOL } from './auth.constants';
import { INVALID_PROVIDER_URL } from './auth.session.constants';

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

/** Navega a la URL de autorización que dio el servidor; solo https, nunca otros esquemas. */
export const redirectToProvider = (authorizationUrl: string): void => {
  const url = new URL(authorizationUrl);
  if (url.protocol !== PROVIDER_URL_PROTOCOL) throw new Error(INVALID_PROVIDER_URL);
  window.location.assign(url.href);
};
