import createClient, { type Middleware } from 'openapi-fetch';
import type { paths } from '@salepilot/contract';
import { getApiBaseUrl } from './baseUrl';
import { apiErrorFromResponse } from './errors';
import { getAccessToken } from './tokenStore';
import { refreshAccessToken } from './refresh';

/** Rutas sin sesión: no llevan Authorization ni reintento tras 401 (un 401 aquí es una credencial o un código erróneo). */
export const PUBLIC_PATHS: readonly string[] = [
  '/cp/auth/login',
  '/cp/auth/mfa/verify',
  '/cp/auth/mfa/enroll/start',
  '/cp/auth/mfa/enroll/confirm',
  '/cp/auth/refresh',
];
/** Rutas que envían o fijan la cookie de refresh (HttpOnly, SameSite=Strict). */
const COOKIE_PATHS: readonly string[] = [...PUBLIC_PATHS, '/cp/auth/logout'];

/** Defensa anti-CSRF (R10-CP-05): el servidor exige esta cabecera en toda mutación `/cp/*`; un sitio ajeno no puede fijarla. */
export const CLIENT_HEADER = 'X-Requested-With';
export const CLIENT_HEADER_VALUE = 'SalePilot-Client';
/** Cabecera tipada que el contrato declara obligatoria en toda mutación `/cp/*` (`SalePilotClientHeader`). El middleware la fija igualmente en toda petición. */
export const CLIENT_HEADERS = { 'X-Requested-With': 'SalePilot-Client' } as const;

/** Copia de la petición original por id: el cuerpo de un POST se consume al enviarlo y el reintento necesita una copia. */
const pending = new Map<string, Request>();

const middleware: Middleware = {
  onRequest({ request, schemaPath, id }) {
    request.headers.set(CLIENT_HEADER, CLIENT_HEADER_VALUE);
    if (!PUBLIC_PATHS.includes(schemaPath)) {
      pending.set(id, request.clone());
      const token = getAccessToken();
      if (token) request.headers.set('Authorization', `Bearer ${token}`);
    }
    return COOKIE_PATHS.includes(schemaPath) ? new Request(request, { credentials: 'include' }) : request;
  },

  async onResponse({ response, schemaPath, id }) {
    const original = pending.get(id);
    pending.delete(id);
    let final = response;

    // Un único refresh y un único reintento tras 401; si falla, la sesión se cierra (lo decide quien llamó a configureSessionLoss).
    if (response.status === 401 && !PUBLIC_PATHS.includes(schemaPath) && original) {
      const token = await refreshAccessToken();
      if (token) {
        const retry = original.clone();
        retry.headers.set('Authorization', `Bearer ${token}`);
        final = await globalThis.fetch(retry);
      }
    }

    if (!final.ok) {
      throw await apiErrorFromResponse(final);
    }
    return final === response ? undefined : final;
  },

  onError({ id }) {
    pending.delete(id);
  },
};

/**
 * `fetch` se resuelve en cada llamada (no al cargar el módulo): así el cliente usa siempre el `fetch` vigente, el mismo
 * que el refresh y que el interceptor de los mocks. Capturarlo al importar dejaba al cliente con uno ya sustituido.
 */
export const cpClient = createClient<paths>({ baseUrl: getApiBaseUrl(), fetch: (request) => globalThis.fetch(request) });
cpClient.use(middleware);
