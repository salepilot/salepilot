import cookie from '@fastify/cookie';
import Fastify, { type FastifyInstance } from 'fastify';
import type { AppConfig } from '../config/env.js';
import { newId } from '../shared/ids.js';
import { notFoundBody, toApiError } from '../shared/errors.js';
import type { RouteKit, RouteModule } from './contract/routeKit.js';
import { registerHealthRoutes, type HealthDeps } from './routes/health.js';

export interface ServerDeps extends HealthDeps {
  config: Pick<AppConfig, 'LOG_LEVEL'>;
  /** Pruebas: desactiva el registro. */
  silent?: boolean;
  /** Operaciones del contrato: el kit valida y aplica los roles; cada módulo registra las suyas. */
  contract?: { kit: RouteKit; modules: readonly RouteModule[] };
}

export const buildServer = (deps: ServerDeps): FastifyInstance => {
  const app = Fastify({
    genReqId: () => newId('req'),
    // Cuerpos de petición y respuesta no se registran; las credenciales se redactan por si acaso.
    logger: deps.silent
      ? false
      : {
          level: deps.config.LOG_LEVEL,
          redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
        },
    // El límite de cuerpo evita cargas abusivas antes de validar.
    bodyLimit: 1_048_576,
  });

  void app.register(cookie);
  app.decorateRequest('auth', null);

  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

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
