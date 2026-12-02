import { createHmac } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { newId } from '../../../shared/ids.js';
import { rateLimited } from '../../../shared/errors.js';
import type { CpWebhookFailureStore, WebhookFailureRecord } from '../application/ports.js';
import { ABUSE_POLICY } from '../domain/platform.js';
import type { AbuseEventRecorder } from './mongoPlatformStores.js';

/** Rutas donde un 401 cuenta como acceso fallido (no el 401 de una sesión vencida). */
const AUTH_FAILURE_PATHS: readonly string[] = [
  '/api/v1/auth/login',
  '/api/v1/auth/otp/verify',
  '/api/v1/auth/passkey/verify',
  '/api/v1/auth/impersonation/exchange',
  '/api/v1/auth/reset-password',
  '/api/v1/auth/signup/verify',
];

/** Nunca se bloquean: el Control Plane (para poder liberar), los webhooks de proveedores, los trabajos y la salud. */
const EXEMPT_PREFIXES: readonly string[] = ['/api/v1/cp/', '/webhooks/', '/internal/', '/health', '/ready'];

const reasonOf = (status: number): WebhookFailureRecord['reason'] => {
  if (status === 401 || status === 403) return 'invalid_signature';
  if (status === 404) return 'unknown_tenant';
  if (status === 429) return 'rate_limited';
  if (status === 503) return 'unavailable';
  return status >= 500 ? 'server_error' : 'bad_payload';
};

export interface RequestObserver {
  /** Antes de la ruta: rechaza con 429 al origen con bloqueo vigente. */
  beforeRequest(request: FastifyRequest): Promise<void>;
  /** Después de responder: anota fallos de webhooks y eventos de abuso. Nunca lanza ni espera. */
  afterResponse(request: FastifyRequest, statusCode: number): void;
}

/**
 * Observa las peticiones para el Control Plane sin tocar los módulos: guarda fallos de webhooks (proveedor, estado y negocio,
 * nunca el cuerpo) y cuenta eventos de abuso por resumen irreversible de la IP (HMAC; la IP no se guarda). Aplica los
 * bloqueos temporales que decide el Control Plane, con una lista en memoria que se renueva cada pocos segundos.
 */
export const createRequestObserver = (deps: { abuse: AbuseEventRecorder; failures: CpWebhookFailureStore; secret: string; clock: { now(): Date } }): RequestObserver => {
  const blockedRequests = new WeakSet<FastifyRequest>();
  let blocked = new Set<string>();
  let loadedAt = 0;

  const ipIdOf = (ip: string): string => createHmac('sha256', deps.secret).update(`abuse:${ip}`).digest('hex').slice(0, ABUSE_POLICY.subjectIdLength);
  const pathOf = (request: FastifyRequest): string => request.url.split('?')[0] ?? '';

  const refresh = async (): Promise<void> => {
    if (Date.now() - loadedAt < ABUSE_POLICY.blockCacheMs) return;
    loadedAt = Date.now();
    try {
      blocked = new Set(await deps.abuse.activeSubjects(deps.clock.now()));
    } catch {
      // Sin lectura se conserva la última lista: una falla de la base no debe tumbar el servicio.
    }
  };

  return {
    beforeRequest: async (request) => {
      const path = pathOf(request);
      if (EXEMPT_PREFIXES.some((prefix) => path.startsWith(prefix))) return;
      await refresh();
      if (blocked.size > 0 && blocked.has(ipIdOf(request.ip))) {
        blockedRequests.add(request);
        throw rateLimited(60);
      }
    },

    afterResponse: (request, statusCode) => {
      const path = pathOf(request);
      const at = deps.clock.now();
      if (statusCode >= 400 && (path.startsWith('/webhooks/pagos/') || path === '/webhooks/canales/meta')) {
        const payments = path.startsWith('/webhooks/pagos/');
        const tenantId = payments ? (path.split('/')[3] ?? null) : null;
        void deps.failures
          .insert({ id: newId('whf'), provider: payments ? 'payments' : 'meta', at, status: statusCode, reason: reasonOf(statusCode), tenantId, retryable: statusCode >= 500 || statusCode === 429 })
          .catch(() => undefined);
        return;
      }
      if (blockedRequests.has(request)) return;
      const kind = statusCode === 429 ? 'rate_limited' : statusCode === 401 && AUTH_FAILURE_PATHS.includes(path) ? 'auth_failed' : null;
      if (kind === null || path.startsWith('/api/v1/cp/')) return;
      void deps.abuse.record({ kind, ipId: ipIdOf(request.ip), tenantId: request.auth?.tenantId ?? null, at }).catch(() => undefined);
    },
  };
};
