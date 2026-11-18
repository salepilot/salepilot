import Fastify, { type FastifyInstance } from 'fastify';
import type { AppConfig } from '../config/env.js';
import { newId } from '../shared/ids.js';
import { notFoundBody, toApiError } from './errors.js';
import { registerHealthRoutes, type HealthDeps } from './routes/health.js';

export interface ServerDeps extends HealthDeps {
  config: Pick<AppConfig, 'LOG_LEVEL'>;
  /** Pruebas: desactiva el registro. */
  silent?: boolean;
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

  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  app.setErrorHandler((error: unknown, request, reply) => {
    const { statusCode, body } = toApiError(error, request.id);
    if (statusCode >= 500) {
      request.log.error({ err: error }, 'unhandled_error');
    }
    return reply.code(statusCode).send(body);
  });

  app.setNotFoundHandler((request, reply) => reply.code(404).send(notFoundBody(request.id)));

  registerHealthRoutes(app, { isReady: deps.isReady });
  return app;
};
