import { delay, http, HttpResponse } from 'msw';
import { getDevState, type EndpointOverride } from './devState';
import { annotateRequest } from './panel/requestLog';

const API_PREFIX = '/api/v1';

const errorBody = (code: string, message: string, requestId: string) => ({ code, message, requestId });

/** Convierte un patrón (`/orders/:id`, `/products/*`) en expresión regular anclada. */
const toRegExp = (pattern: string): RegExp => {
  const source = pattern
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/:[A-Za-z0-9_]+/g, '[^/]+')
    .replace(/\*/g, '.*');
  return new RegExp(`^${source}$`);
};

export const matchesOverride = (override: EndpointOverride, method: string, path: string): boolean =>
  (override.method === '*' || override.method === method.toUpperCase()) && toRegExp(override.path).test(path);

/** Respuesta de un escenario, o `undefined` si la petición debe seguir a su handler normal. */
const respond = (kind: EndpointOverride['kind'], method: string, status?: number): Response | undefined => {
  switch (kind) {
    case 'offline':
      return HttpResponse.error();
    case 'forbidden':
      return HttpResponse.json(errorBody('forbidden', 'No tienes permiso para esta acción.', 'req_403'), { status: 403 });
    case 'unauthorized':
      return HttpResponse.json(errorBody('unauthenticated', 'Tu sesión venció. Inicia sesión de nuevo.', 'req_401'), { status: 401 });
    case 'server_error':
      return HttpResponse.json(errorBody('server_error', 'Error interno simulado', 'req_500'), { status: status ?? 500 });
    case 'rate_limited':
      return HttpResponse.json(errorBody('rate_limited', 'Demasiadas solicitudes', 'req_429'), {
        status: 429,
        headers: { 'Retry-After': '30' },
      });
    case 'empty':
      return method === 'GET' ? HttpResponse.json({ items: [], nextCursor: null }) : undefined;
    case 'slow':
      return undefined;
  }
};

/**
 * Primer handler de la lista: aplica latencia y escenarios de UX (sin conexión, sin permiso, errores, vacío)
 * en el borde de red. Si no hay escenario devuelve `undefined` y MSW sigue con el handler del endpoint,
 * así las features nuevas heredan los estados sin escribir código extra.
 */
export const scenarioMiddleware = http.all(`${API_PREFIX}/*`, async ({ request, requestId }) => {
  const state = getDevState();
  const path = new URL(request.url).pathname.slice(API_PREFIX.length);
  const override = state.overrides.find((candidate) => matchesOverride(candidate, request.method, path));

  const waitMs = override?.kind === 'slow' ? (override.delayMs ?? 3000) : state.latencyMs;
  if (waitMs > 0) await delay(waitMs);

  if (state.offline) {
    annotateRequest(requestId, 'Sin conexión');
    return respond('offline', request.method);
  }
  if (override) {
    annotateRequest(requestId, `Override ${override.method} ${override.path} → ${override.kind}`);
    return respond(override.kind, request.method, override.status);
  }
  if (state.forbidden) {
    annotateRequest(requestId, 'Sin permiso (403 global)');
    return respond('forbidden', request.method);
  }
  if (state.simulateError500) {
    annotateRequest(requestId, 'Error 500 global');
    return respond('server_error', request.method);
  }
  if (state.simulateError429) {
    annotateRequest(requestId, 'Error 429 global');
    return respond('rate_limited', request.method);
  }
  return undefined;
});
