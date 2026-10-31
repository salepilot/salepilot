import { z } from 'zod';
import { fallbackMockFetch, getBaseUrl } from '@/shared/api/client';
import { env, isMockingEnabled } from '@/shared/config/env';
import { authPath, goToThisApp } from '@/shared/navigation';
import { GOOGLE_INTENT_PARAM, JSON_ACCEPT, MOCK_GOOGLE_START_PATH, PROVIDER_URL_PROTOCOL, RETURN_PARAMS } from './auth.constants';
import { INVALID_PROVIDER_URL } from './auth.session.constants';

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

const mockStartSchema = z.object({ returnUrl: z.string().startsWith(authPath.accessReturn()) });

/**
 * Con mocks activos una navegación completa a /api/v1 no pasa por MSW (llegaría al servidor de desarrollo).
 * Se pide el retorno con fetch, que sí intercepta el mock, y se vuelve a la pantalla de retorno de esta app.
 */
const startMockGoogleAuth = async (intent: GoogleIntent): Promise<void> => {
  const failedReturn = `${authPath.accessReturn()}?${RETURN_PARAMS.status}=error&${RETURN_PARAMS.reason}=oauth_failed`;
  const url = `${getBaseUrl()}${MOCK_GOOGLE_START_PATH}?${GOOGLE_INTENT_PARAM}=${intent}`;
  const init: RequestInit = {
    headers: { Accept: JSON_ACCEPT },
    credentials: 'include',
  };

  try {
    let response = await fetch(url, init);

    // En una IP LAN por HTTP el Service Worker de MSW no puede registrarse (contexto no seguro).
    // Vite responde la SPA en HTML; se reintenta con el fallback en memoria para que el login funcione igual.
    // eslint-disable-next-line i18next/no-literal-string -- nombre de cabecera HTTP, no texto visible
    const contentType = response.headers.get('content-type') ?? '';
    if (!response.ok || contentType.includes('text/html')) {
      const mocked = await fallbackMockFetch(url, init);
      if (mocked) response = mocked;
    }

    const parsed = mockStartSchema.safeParse(await response.json().catch(() => null));
    goToThisApp(response.ok && parsed.success ? parsed.data.returnUrl : failedReturn);
  } catch {
    const mocked = await fallbackMockFetch(url, init);
    const parsed = mocked ? mockStartSchema.safeParse(await mocked.json().catch(() => null)) : null;
    goToThisApp(mocked?.ok && parsed?.success ? parsed.data.returnUrl : failedReturn);
  }
};

/** Navega a la URL de autorización que dio el servidor; solo https (o esta misma app, como en los mocks). */
export const redirectToProvider = (authorizationUrl: string): void => {
  const url = new URL(authorizationUrl);
  const isThisApp = url.origin === window.location.origin;
  if (url.protocol !== PROVIDER_URL_PROTOCOL && !isThisApp) throw new Error(INVALID_PROVIDER_URL);
  if (isThisApp) {
    goToThisApp(`${url.pathname}${url.search}`);
    return;
  }
  window.location.assign(url.href);
};
