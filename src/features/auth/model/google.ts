import { getBaseUrl } from '@/shared/api/client';
import { requestMockGoogleStart } from '@/shared/api/googleStart';
import { env, isMockingEnabled } from '@/shared/config/env';
import { authPath, goToThisApp } from '@/shared/navigation';
import { RETURN_PARAMS } from './auth.constants';

export type GoogleIntent = 'login' | 'signup';

/** Bandera de entorno: sin ella el botón de Google no se muestra. */
export const isGoogleAuthEnabled = (): boolean => env.VITE_AUTH_GOOGLE_ENABLED;

/**
 * Inicia OAuth con Google. Es una navegación completa: el servidor redirige a Google y,
 * al volver, a /acceso/retorno. Nunca viajan tokens por la URL.
 */
export const startGoogleAuth = (intent: GoogleIntent): void => {
  if (isMockingEnabled) {
    void startMockGoogleAuth(intent);
    return;
  }
  window.location.assign(`${getBaseUrl()}/auth/google/start?intent=${intent}`);
};

/**
 * Con mocks activos una navegación completa a /api/v1 no pasa por MSW (llegaría al servidor de desarrollo).
 * El puerto `requestMockGoogleStart` pide el retorno; un fallo de red o de contrato no se esconde con los
 * mocks: se vuelve a la pantalla de retorno con el error.
 */
const startMockGoogleAuth = async (intent: GoogleIntent): Promise<void> => {
  const failedReturn = `${authPath.accessReturn()}?${RETURN_PARAMS.status}=error&${RETURN_PARAMS.reason}=oauth_failed`;
  const returnUrl = await requestMockGoogleStart(intent, authPath.accessReturn());
  goToThisApp(returnUrl ?? failedReturn);
};

/** Navega a la URL de autorización que dio el servidor (solo https o esta misma app). Vive en shared/navigation. */
export { redirectToProvider } from '@/shared/navigation';
