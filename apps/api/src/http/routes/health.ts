import type { FastifyInstance } from 'fastify';
import { unavailableBody } from '../../shared/errors.js';

export interface HealthDeps {
  /** Puerto de disponibilidad: el http no conoce Mongo, solo pregunta si las dependencias responden. */
  isReady: () => Promise<boolean>;
}

export const registerHealthRoutes = (app: FastifyInstance, deps: HealthDeps): void => {
  // Vivo: no toca ninguna dependencia, para que un reinicio no dependa de la base.
  app.get('/health', async () => ({ status: 'ok' as const }));

  app.get('/ready', async (request, reply) => {
    if (await deps.isReady()) {
      return { status: 'ready' as const };
    }
    return reply.code(503).send(unavailableBody(request.id));
  });
};
