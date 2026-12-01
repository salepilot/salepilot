import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { TransferDeps } from '../application/ports.js';
import { readDownload } from '../application/useCases.js';

const mac = (secret: string, purpose: string, data: string): string => createHmac('sha256', secret).update(`${purpose}:${data}`).digest('base64url');

const same = (a: string, b: string): boolean => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

const PATH = '/downloads/transfers';
const params = z.object({ id: z.string().min(1).max(100), part: z.enum(['csv', 'errors']) });
const query = z.object({ token: z.string().min(1).max(300) });

/** Enlaces firmados y temporales: `negocio.vencimiento.firma`. No guardan nada ni abren sesión. */
export const createDownloadLinks = (secret: string, apiPublicUrl: string): TransferDeps['links'] => ({
  urlFor: (tenantId, jobId, part, expiresAt) => {
    const expiry = String(expiresAt.getTime());
    const token = `${tenantId}.${expiry}.${mac(secret, 'transfer-download', `${tenantId}:${jobId}:${part}:${expiry}`)}`;
    return `${apiPublicUrl.replace(/\/+$/, '')}${PATH}/${jobId}/${part}?token=${encodeURIComponent(token)}`;
  },
  digest: (value) => mac(secret, 'transfer-digest', value),
});

/**
 * Descarga de archivos generados. No es una operación del contrato: es la «URL firmada» que entrega el contrato. La
 * consulta no se registra, así la firma no queda en los registros.
 */
export const registerDownloadRoute = (app: FastifyInstance, deps: TransferDeps, secret: string): void => {
  app.get(`${PATH}/:id/:part`, async (request, reply) => {
    const route = params.safeParse(request.params);
    const search = query.safeParse(request.query);
    if (!route.success || !search.success) return reply.callNotFound();
    const [tenantId = '', expiry = '', signature = ''] = search.data.token.split('.');
    const { id, part } = route.data;
    const expected = mac(secret, 'transfer-download', `${tenantId}:${id}:${part}:${expiry}`);
    if (!(Number(expiry) > deps.clock.now().getTime()) || !same(signature, expected)) return reply.callNotFound();
    const download = await readDownload(deps, tenantId, id, part);
    if (!download) return reply.callNotFound();
    // Solo una respuesta enviada completa cuenta como descarga correcta.
    reply.raw.once('finish', () => {
      download.done().catch((error: unknown) => request.log.error({ err: error }, 'transfer_cleanup_failed'));
    });
    return reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${download.fileName}"`)
      .header('cache-control', 'no-store')
      .send(download.content);
  });
};
