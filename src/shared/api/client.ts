import { setUiErrorReader } from '@salepilot/ui/errors/errorReader';
/* eslint-disable i18next/no-literal-string, @typescript-eslint/no-explicit-any */
import createClient, { type Middleware } from 'openapi-fetch';
import { z } from 'zod';
import type { paths } from '@salepilot/contract';
import { apiEvents } from './events';
import { isDevelopmentMode } from '@/shared/config/env';

/** Cabecera anti-CSRF que exige el contrato 0.2 en toda mutación basada en cookie. */
export const CSRF_HEADER_NAME = 'X-Requested-With';
export const CSRF_HEADER_VALUE = 'salepilot';

let accessTokenInMemory: string | null = null;
/** Sube cada vez que la sesión se descarta; una renovación que empezó antes no la revive. */
let sessionEpoch = 0;

export const getAccessToken = (): string | null => accessTokenInMemory;
export const setAccessToken = (token: string | null): void => {
  if (token === null) sessionEpoch += 1;
  accessTokenInMemory = token;
};

/**
 * Sesión suplantada (traspaso del Control Plane): su token no tiene refresh y NUNCA se renueva con la cookie del navegador,
 * que podría ser la sesión propia de la persona. Al vencer, la sesión termina.
 */
let impersonatedSession = false;
export const setImpersonatedSession = (value: boolean): void => {
  impersonatedSession = value;
};
export const isImpersonatedSession = (): boolean => impersonatedSession;

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly requestId: string;
  readonly details?: Record<string, unknown> | undefined;
  readonly retryAfterSeconds?: number | undefined;

  constructor(
    status: number,
    code: string,
    message: string,
    requestId: string,
    details?: Record<string, unknown> | undefined,
    retryAfterSeconds?: number | undefined
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    if (details !== undefined) {
      this.details = details;
    }
    if (retryAfterSeconds !== undefined) {
      this.retryAfterSeconds = retryAfterSeconds;
    }
  }
}

// Los componentes compartidos (`packages/ui`) leen el estado y el id de solicitud de un error de la API con este lector.
setUiErrorReader({
  status: (error) => (error instanceof ApiError ? error.status : undefined),
  requestId: (error) => (error instanceof ApiError ? error.requestId : undefined),
});

const getApiOrigin = (): string => {
  if (typeof window !== 'undefined' && window.location?.origin && !window.location.origin.includes('null')) {
    return window.location.origin;
  }
  return 'http://localhost:3000';
};

export const getBaseUrl = (): string => `${getApiOrigin()}/api/v1`;

/** Códigos del contrato por suspensión del negocio (Control Plane, fase 5). */
export const ACCOUNT_NOT_OPERATIONAL_CODE = 'account_not_operational';
export const SERVICES_NOT_ENABLED_CODE = 'services_not_enabled';
export const STORE_SUSPENDED_CODE = 'store_suspended';

/**
 * Atiende la petición con los mocks en memoria. Solo en desarrollo y solo cuando el servidor de Vite
 * respondió HTML o un 404 sin JSON (sin Service Worker, p. ej. IP LAN por HTTP). Nunca se usa ante un fallo
 * de red: ese fallo debe verse como «sin conexión», también en pruebas.
 */
export async function fallbackMockFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response | null> {
  if (!isDevelopmentMode) {
    return null;
  }
  try {
    const { handlers } = await import('@/mocks/handlers');
    if (!Array.isArray(handlers) || handlers.length === 0) {
      return null;
    }

    const origin =
      typeof window !== 'undefined' && window.location?.origin && !window.location.origin.includes('null')
        ? window.location.origin
        : 'http://localhost:3000';

    let req: Request;
    if (input instanceof Request) {
      req = input.clone();
    } else {
      const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : String(input);
      const fullUrl = rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
        ? rawUrl
        : `${origin}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
      req = new Request(fullUrl, init);
    }

    for (const handler of handlers) {
      const result = await handler.run({
        request: req,
        requestId: `req_${Math.random().toString(36).substring(2, 9)}`,
        resolutionContext: { baseUrl: origin },
      });
      if (result && result.response) {
        return result.response;
      }
    }
  } catch {
    // If mocking handlers are unavailable or throw, fall back to null
  }
  return null;
}

/** `fetch` de la aplicación: el real y, solo en desarrollo y sin Service Worker, los mocks en memoria. */
const apiFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  // El `Request` del fallback se clona ANTES del fetch real: si Vite responde HTML, el primer
  // fetch ya consumió el cuerpo y el mock recibiría un POST vacío (login incluido).
  const fallbackInput = input instanceof Request ? input.clone() : input;

  // Un fallo de red (`fetch` rechaza) se propaga tal cual: no se esconde con los mocks.
  const response = await globalThis.fetch(input, init);
  const contentType = response.headers.get('content-type');
  const isHtmlResponse = Boolean(contentType && contentType.includes('text/html'));
  const isJsonResponse = Boolean(contentType && contentType.includes('json'));
  // Solo el 404 del servidor de desarrollo (sin cuerpo JSON) se resuelve con los mocks: un 404 JSON es la respuesta real de la API.
  const isDevServer404 = response.status === 404 && !isJsonResponse;

  if (isHtmlResponse || isDevServer404) {
    const mockResponse = await fallbackMockFetch(fallbackInput, init);
    if (mockResponse) {
      return mockResponse;
    }

    if (isHtmlResponse) {
      const text = await response.clone().text();
      throw new ApiError(
        response.status || 502,
        'html_response_error',
        'El servidor devolvió una página HTML en lugar de JSON (verifica que MSW esté activo o que la ruta API sea correcta).',
        `req_${Math.random().toString(36).substring(2, 9)}`,
        { previewHtml: text.substring(0, 100) }
      );
    }
  }
  return response;
};

export const apiClient = createClient<paths>({
  baseUrl: getBaseUrl(),
  fetch: (request) => apiFetch(request),
});

/** Código de error del cuerpo JSON de la API; `undefined` si no hay cuerpo válido. */
const readErrorCode = async (response: Response): Promise<string | undefined> => {
  try {
    const body: unknown = await response.clone().json();
    return typeof body === 'object' && body !== null && 'code' in body && typeof body.code === 'string' ? body.code : undefined;
  } catch {
    return undefined;
  }
};

/** Nombre del candado entre pestañas: el refresh token rota y presentar dos veces el mismo cierra la sesión. */
const REFRESH_LOCK = 'salepilot.auth.refresh';
const refreshResponseSchema = z.object({ accessToken: z.string().min(1) });

const requestRefresh = async (): Promise<string | null> => {
  if (impersonatedSession) {
    setAccessToken(null);
    apiEvents.emit('session_expired', {});
    return null;
  }
  const epoch = sessionEpoch;
  try {
    const response = await apiFetch(`${getBaseUrl()}/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
      },
      // Con `Content-Type: application/json` el API (Fastify) rechaza un cuerpo vacío con 400 (`bad_request`).
      body: '{}',
      credentials: 'include',
    });
    // La sesión se cerró mientras se esperaba: la respuesta ya no se adopta.
    if (epoch !== sessionEpoch) return null;

    // La plataforma suspendió el negocio: pantalla propia y nada del negocio en memoria.
    if (response.status === 403 && (await readErrorCode(response)) === ACCOUNT_NOT_OPERATIONAL_CODE) {
      setAccessToken(null);
      apiEvents.emit('account_not_operational', {});
      apiEvents.emit('session_expired', {});
      return null;
    }

    // Solo un rechazo del servidor termina la sesión. Un 5xx, un límite o un corte de red son temporales.
    if (response.status === 401 || response.status === 403) {
      setAccessToken(null);
      apiEvents.emit('unauthorized', { message: 'La sesión ha expirado.' });
      apiEvents.emit('session_expired', {});
      return null;
    }
    if (!response.ok) return null;

    const parsed = refreshResponseSchema.safeParse(await response.json());
    if (!parsed.success || epoch !== sessionEpoch) return null;
    setAccessToken(parsed.data.accessToken);
    return parsed.data.accessToken;
  } catch {
    return null;
  }
};

let refreshPromise: Promise<string | null> | null = null;

/** Renueva el access token: una sola petición por pestaña y, entre pestañas, una detrás de otra. */
export function attemptTokenRefresh(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  const run = async (): Promise<string | null> => (locks ? await locks.request(REFRESH_LOCK, requestRefresh) : await requestRefresh());
  refreshPromise = run().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

/**
 * Copia de cada petición hecha antes de enviarla: el `fetch` consume el cuerpo y una petición ya usada no se puede
 * repetir. `WeakMap`: la copia se libera junto con la petición original.
 */
const retryCopies = new WeakMap<Request, Request>();

/** Tras un 401 renueva el token y repite la petición una sola vez; devuelve la respuesta que deba procesarse. */
const retryWithFreshToken = async (response: Response, request: Request): Promise<Response> => {
  const copy = retryCopies.get(request);
  if (response.status !== 401 || !copy) return response;
  retryCopies.delete(request);
  const token = await attemptTokenRefresh();
  if (!token) return response;
  copy.headers.set('Authorization', `Bearer ${token}`);
  return apiFetch(copy);
};

const isSessionMfaPath = (path: string): boolean => path.startsWith('/auth/mfa') && path !== '/auth/mfa/verify';

const MAINTENANCE_CODES: ReadonlySet<string> = new Set(['maintenance', 'unknown_error', 'html_response_error']);

const apiMiddleware: Middleware = {
  onRequest({ request, schemaPath }) {
    request.headers.set(CSRF_HEADER_NAME, CSRF_HEADER_VALUE);

    if (accessTokenInMemory) {
      request.headers.set('Authorization', `Bearer ${accessTokenInMemory}`);
    }

    if (schemaPath.startsWith('/auth/')) {
      const withCookies = new Request(request, { credentials: 'include' });
      // La verificación en dos pasos de una sesión abierta renueva el token vencido como el resto del panel
      // (instalar la app puede tardar más que su vigencia).
      if (isSessionMfaPath(schemaPath)) retryCopies.set(withCookies, withCookies.clone());
      return withCookies;
    }

    retryCopies.set(request, request.clone());
    return request;
  },

  async onResponse({ response: firstResponse, request, schemaPath }) {
    const response = await retryWithFreshToken(firstResponse, request);
    if (response.ok && response !== firstResponse) {
      return response;
    }

    if (!response.ok) {
      let code = 'unknown_error';
      let message = 'Ocurrió un error inesperado al procesar la solicitud.';
      let requestId = `req_${Math.random().toString(36).substring(2, 9)}`;
      let details: Record<string, unknown> | undefined = undefined;

      try {
        const clonedRes = response.clone();
        const text = await clonedRes.text();
        if (text.trim().startsWith('<')) {
          code = 'html_response_error';
          message = 'El servidor devolvió una página HTML en lugar de JSON.';
        } else {
          const errorData = JSON.parse(text) as {
            code?: string;
            message?: string;
            requestId?: string;
            details?: Record<string, unknown>;
          };
          if (errorData && typeof errorData === 'object') {
            if (typeof errorData.code === 'string') code = errorData.code;
            if (typeof errorData.message === 'string') message = errorData.message;
            if (typeof errorData.requestId === 'string') requestId = errorData.requestId;
            if (errorData.details && typeof errorData.details === 'object') {
              details = errorData.details;
            }
          }
        }
      } catch {
        // Fallback for non-JSON responses
      }

      // Eventos globales por código HTTP
      if (response.status === 401) {
        apiEvents.emit('unauthorized', { message });
      } else if (response.status === 402) {
        apiEvents.emit('payment_required', { code, message, requestId, details });
      } else if (response.status === 403 && code === ACCOUNT_NOT_OPERATIONAL_CODE) {
        apiEvents.emit('account_not_operational', { requestId });
      } else if (response.status === 403 && code !== SERVICES_NOT_ENABLED_CODE) {
        // «El negocio no vende servicios» no es un permiso que falte: la pantalla lo explica donde se pidió.
        apiEvents.emit('forbidden', { message, requestId, path: schemaPath });
      } else if (response.status === 429) {
        const retryAfterHeader = response.headers.get('Retry-After');
        const retryAfterSeconds = retryAfterHeader ? parseInt(retryAfterHeader, 10) || 30 : 30;
        apiEvents.emit('rate_limited', { retryAfterSeconds, message });
      } else if (response.status >= 500 && code !== STORE_SUSPENDED_CODE) {
        apiEvents.emit('server_error', { status: response.status, message, requestId });
      }

      // Pantalla completa de mantenimiento solo si el 503 es de mantenimiento o no viene de la API (un proxy o el
      // alojamiento). Un 503 de una función (correo, pagos) o de una tienda suspendida se muestra donde se pidió.
      if (response.status === 503 && MAINTENANCE_CODES.has(code)) {
        const retryAfterHeader = response.headers.get('Retry-After');
        const retryAfterSeconds = retryAfterHeader ? parseInt(retryAfterHeader, 10) || undefined : undefined;
        apiEvents.emit('maintenance', {
          requestId,
          ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
        });
      }

      const retryAfterValue = parseInt(response.headers.get('Retry-After') ?? '', 10);
      throw new ApiError(
        response.status,
        code,
        message,
        requestId,
        details,
        Number.isNaN(retryAfterValue) ? undefined : retryAfterValue
      );
    }
  },
};

apiClient.use(apiMiddleware);

export async function loadSurfaceConfig(): Promise<any | null> {
  try {
    const res = await fetch('/config.json');
    if (res.ok) {
      // Ensure we don't try to parse html if missing
      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('text/html')) {
        return null;
      }
      return await res.json();
    }
  } catch {
    // ignore
  }
  return null;
}
