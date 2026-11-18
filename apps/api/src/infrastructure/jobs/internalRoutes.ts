import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { notFound, unauthenticated } from '../../shared/errors.js';
import type { JobSystem } from '../../shared/jobs/types.js';

const params = z.object({ name: z.string().regex(/^[a-z0-9-]{1,64}$/) });

/** PROPUESTA (ajustable): trabajos en cola que se atienden por cada llamada del cron. */
const DUE_BATCH = 20;
/** Nombre reservado: atiende la cola de trabajos vencidos. */
export const QUEUE_JOB_NAME = 'queue';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

const hasValidSecret = (header: string | undefined, secret: string): boolean => {
  const match = header?.match(/^Bearer\s+(\S+)$/i);
  // Se comparan los resúmenes SHA-256: tiempo constante y sin importar el largo del valor recibido.
  return match?.[1] !== undefined && timingSafeEqual(digest(match[1]), digest(secret));
};

/**
 * Rutas internas para el cron de Railway. No son del contrato (como `/health`) ni de la API pública: viven fuera de
 * `/api/v1`. Sin `JOBS_SECRET` no se registran. `POST /internal/jobs/queue` atiende la cola; cualquier otro nombre
 * dispara el trabajo programado con ese nombre.
 */
export const registerInternalRoutes = (app: FastifyInstance, deps: { secret: string | undefined; jobs: JobSystem }): void => {
  const secret = deps.secret;
  if (secret === undefined) {
    return;
  }
  app.post('/internal/jobs/:name', async (request) => {
    if (!hasValidSecret(request.headers.authorization, secret)) {
      throw unauthenticated();
    }
    const parsed = params.safeParse(request.params);
    if (!parsed.success) {
      throw notFound();
    }
    const { name } = parsed.data;
    if (name === QUEUE_JOB_NAME) {
      return { name, status: 'completed', result: await deps.jobs.runDue(DUE_BATCH) };
    }
    const outcome = await deps.jobs.runScheduled(name);
    if (outcome === null) {
      throw notFound();
    }
    return { name, ...outcome };
  });
};
