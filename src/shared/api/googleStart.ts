import { z } from 'zod';
import { fallbackMockFetch, getBaseUrl } from './client';

export type GoogleStartIntent = 'login' | 'signup';

const MOCK_GOOGLE_START_PATH = '/auth/google/start';
const JSON_ACCEPT = 'application/json';
const HTML_CONTENT_TYPE = 'text/html';

const startResponseSchema = z.object({ returnUrl: z.string() });

/**
 * Puerto del inicio de OAuth con Google cuando hay mocks activos: una navegación completa a /api/v1 no pasa
 * por MSW, así que se pide el retorno con fetch. Devuelve la URL de retorno validada (debe empezar por
 * `returnPrefix`) o `null` ante cualquier fallo (red, HTTP, cuerpo inválido); nunca lanza.
 * En una IP LAN por HTTP el Service Worker no se registra: si llega HTML se usa el fallback en memoria.
 */
export const requestMockGoogleStart = async (
  intent: GoogleStartIntent,
  returnPrefix: string,
): Promise<string | null> => {
  const url = `${getBaseUrl()}${MOCK_GOOGLE_START_PATH}?intent=${intent}`;
  const init: RequestInit = { headers: { Accept: JSON_ACCEPT }, credentials: 'include' };
  try {
    let response = await fetch(url, init);
    // eslint-disable-next-line i18next/no-literal-string -- nombre de cabecera HTTP, no texto visible
    const contentType = response.headers.get('content-type') ?? '';
    if (!response.ok || contentType.includes(HTML_CONTENT_TYPE)) {
      const mocked = await fallbackMockFetch(url, init);
      if (mocked) response = mocked;
    }
    const parsed = startResponseSchema.safeParse(await response.json().catch(() => null));
    if (!response.ok || !parsed.success || !parsed.data.returnUrl.startsWith(returnPrefix)) return null;
    return parsed.data.returnUrl;
  } catch {
    return null;
  }
};
