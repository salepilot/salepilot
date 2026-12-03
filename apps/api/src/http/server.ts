import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import type { AppConfig } from '../config/env.js';
import { IMAGE_MAX_BYTES } from '../infrastructure/files/imageProcessor.js';
import { newId } from '../shared/ids.js';
import { forbidden, notFoundBody, toApiError } from '../shared/errors.js';
import { maskForViewer } from '../shared/privacy/maskForViewer.js';
import type { RouteKit, RouteModule } from './contract/routeKit.js';
import { isPublicRoute } from './publicLimit.js';
import { registerHealthRoutes, type HealthDeps } from './routes/health.js';

export interface ServerDeps extends HealthDeps {
  config: Pick<AppConfig, 'LOG_LEVEL'> & Partial<Pick<AppConfig, 'CORS_ALLOWED_ORIGINS' | 'TRUST_PROXY' | 'NODE_ENV' | 'APP_BASE_URL'>>;
  /** Pruebas: desactiva el registro. */
  silent?: boolean;
  /** Operaciones del contrato: el kit valida y aplica los roles; cada módulo registra las suyas. */
  contract?: { kit: RouteKit; modules: readonly RouteModule[] };
  /** Techo global por IP de las rutas públicas (tienda y landing): responde 429 con `Retry-After` al superarlo. */
  publicLimiter?: (ip: string) => Promise<void>;
  /** Observador de peticiones (bloqueos temporales, fallos de webhooks y abuso del Control Plane). */
  observer?: { beforeRequest(request: FastifyRequest): Promise<void>; afterResponse(request: FastifyRequest, statusCode: number): void };
}

/** Confía solo en los `hops` proxies más cercanos: la IP del cliente es la que anotó el último de ellos. */
const trustedHops = (hops: number | false): false | ((address: string, hop: number) => boolean) =>
  hops === false ? false : (_address, hop) => hop < hops;

/**
 * Rutas de sesión (cookie): un navegador solo puede llamarlas desde el panel, no desde una tienda del mismo dominio.
 * Se compara la ruta **ya emparejada** (`routeOptions.url`, decodificada) y no la cruda: `/api/v1/%61uth/logout` empareja
 * la misma ruta que `/api/v1/auth/logout`, así la codificación no evita el control.
 */
const AUTH_ROUTE_PREFIX = '/api/v1/auth/';
const isAuthRoute = (request: FastifyRequest): boolean => (request.routeOptions.url ?? '').startsWith(AUTH_ROUTE_PREFIX);

export const buildServer = (deps: ServerDeps): FastifyInstance => {
  const app = Fastify({
    genReqId: () => newId('req'),
    // Cuerpos de petición y respuesta no se registran; las credenciales se redactan por si acaso.
    logger: deps.silent
      ? false
      : {
          level: deps.config.LOG_LEVEL,
          redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
          // Sin la consulta de la dirección (códigos de OAuth, tokens de verificación, búsquedas por nombre) ni la IP.
          serializers: { req: (request) => ({ method: String(request.method), url: String(request.url).split('?')[0] ?? '' }) },
        },
    // El límite de cuerpo evita cargas abusivas antes de validar.
    bodyLimit: 1_048_576,
    // Solo detrás de un proxy de confianza: así `request.ip` es la del cliente y no la del proxy.
    trustProxy: trustedHops(deps.config.TRUST_PROXY ?? false),
  });

  const allowedOrigins = deps.config.CORS_ALLOWED_ORIGINS ?? [];
  if (allowedOrigins.length > 0) {
    // Lista exacta (nunca `*`): con credenciales el navegador exige el origen concreto. Sin lista no hay CORS.
    void app.register(cors, {
      origin: allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['authorization', 'content-type', 'idempotency-key', 'if-match', 'last-event-id', 'x-requested-with'],
      exposedHeaders: ['x-request-id', 'retry-after', 'etag', 'x-conversation-id', 'x-conversation-token', 'x-reply-ids'],
      maxAge: 600,
    });
  }
  void app.register(cookie);
  // Subida de archivos: un solo archivo por petición y tope de tamaño antes de leerlo completo.
  void app.register(multipart, { limits: { fileSize: IMAGE_MAX_BYTES, files: 1, fields: 4, parts: 6 } });
  app.decorateRequest('auth', null);
  app.decorateRequest('cp', null);

  if (deps.config.NODE_ENV === 'production') {
    // Las rutas de sesión usan cookie: un navegador solo puede llamarlas desde el panel, no desde una tienda del mismo
    // dominio. Sin `Origin` (llamadas entre servidores) no hay cookie que proteger.
    const panelOrigins = new Set([...(deps.config.APP_BASE_URL ? [new URL(deps.config.APP_BASE_URL).origin] : []), ...allowedOrigins]);
    app.addHook('onRequest', async (request) => {
      const origin = request.headers.origin;
      if (request.method !== 'GET' && isAuthRoute(request) && origin !== undefined && !panelOrigins.has(origin)) throw forbidden();
    });
  }

  const { publicLimiter } = deps;
  if (publicLimiter) {
    app.addHook('onRequest', async (request) => {
      if (isPublicRoute(request.url)) await publicLimiter(request.ip);
    });
  }

  const { observer } = deps;
  if (observer) {
    app.addHook('onRequest', async (request) => observer.beforeRequest(request));
    app.addHook('onResponse', async (request, reply) => observer.afterResponse(request, reply.statusCode));
  }

  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id);
    reply.header('x-content-type-options', 'nosniff');
    reply.header('referrer-policy', 'no-referrer');
    if (deps.config.NODE_ENV === 'production') reply.header('strict-transport-security', 'max-age=31536000; includeSubDomains');
    // Las respuestas con sesión o datos del negocio no se guardan en cachés intermedias.
    if (request.headers.authorization !== undefined || isAuthRoute(request)) reply.header('cache-control', 'no-store');
  });

  app.addHook('preSerialization', async (request, _reply, payload) => maskForViewer(request.auth?.role, request.url, payload));

  app.setErrorHandler((error: unknown, request, reply) => {
    const { statusCode, body, retryAfterSeconds } = toApiError(error, request.id);
    if (retryAfterSeconds !== undefined) {
      void reply.header('retry-after', String(retryAfterSeconds));
    }
    if (statusCode >= 500) {
      request.log.error({ err: error }, 'unhandled_error');
    }
    return reply.code(statusCode).send(body);
  });

  app.setNotFoundHandler((request, reply) => reply.code(404).send(notFoundBody(request.id)));

  registerHealthRoutes(app, { isReady: deps.isReady });

  if (deps.contract) {
    const { kit, modules } = deps.contract;
    app.setValidatorCompiler(({ schema, httpPart }) => kit.validators.compile(schema, httpPart ?? 'body'));
    for (const register of modules) {
      register(app, kit);
    }
  }
  return app;
};
