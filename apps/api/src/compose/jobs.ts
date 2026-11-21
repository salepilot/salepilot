import type { FastifyInstance } from 'fastify';
import { expireInboundMedia } from '../modules/conversations/application/mediaRetention.js';
import { MEDIA_RETENTION_DAYS } from '../modules/conversations/domain/rules.js';
import { expireStaleAttempts, verifyConnectedProviders, type PaymentDeps } from '../modules/payments/application/useCases.js';
import { createJobSystem } from '../infrastructure/jobs/jobSystem.js';
import { registerInternalRoutes } from '../infrastructure/jobs/internalRoutes.js';
import { cleanupOrphanImages } from '../modules/catalog/application/orphanImages.js';
import { createMongoImageReferences } from '../modules/catalog/infrastructure/mongoProductStore.js';
import type { Platform } from './platform.js';

/** Trabajos: el cron de Railway llama `POST /internal/jobs/:name`; `queue` atiende la cola de reintentos. */
export const registerJobs = (app: FastifyInstance, p: Platform, paymentDeps: PaymentDeps): void => {
  const { config, mongo, clock, storage } = p;
  const jobs = createJobSystem({ db: mongo.db, clock });
  jobs.registry.scheduled('catalog-orphan-images', async () => {
    const summary = await cleanupOrphanImages({
      files: storage,
      references: createMongoImageReferences(mongo.db),
      state: jobs.state,
      clock,
      graceHours: config.FILE_ORPHAN_GRACE_HOURS,
      maxScan: 5000,
    });
    return { ...summary };
  });
  // Conversaciones: los adjuntos entrantes viven lo mismo que los mensajes (90 días) y luego se borran.
  jobs.registry.scheduled('conversations-expire-media', async () => ({
    ...(await expireInboundMedia({ files: storage, state: jobs.state, clock, retentionDays: MEDIA_RETENTION_DAYS, maxScan: 5000 })),
  }));
  // Cobros: Wompi no avisa cuando vence una dirección de cobro, así que el servidor la cierra; y revisa las llaves cada día.
  jobs.registry.scheduled('payments-expire-attempts', async () => ({ ...(await expireStaleAttempts(paymentDeps)) }));
  jobs.registry.scheduled('payments-verify-providers', async () => ({ ...(await verifyConnectedProviders(paymentDeps)) }));
  registerInternalRoutes(app, { secret: config.JOBS_SECRET, jobs });
};
