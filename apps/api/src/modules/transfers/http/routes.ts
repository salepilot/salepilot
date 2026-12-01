import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { invalidFile, unauthenticated, validationFailed } from '../../../shared/errors.js';
import type { TransferDeps } from '../application/ports.js';
import { confirmImport, createExport, createImport, getExport, getImport, listExports, listImports } from '../application/useCases.js';
import { TRANSFER_LIMITS } from '../domain/types.js';

const idParams = z.object({ id: z.string().min(1).max(200) });
const entitySchema = z.enum(['catalog_products', 'orders', 'contacts']);

const idempotencyKey = (headers: Record<string, unknown>): string | undefined => {
  const value = headers['idempotency-key'];
  return typeof value === 'string' ? value : undefined;
};

const isTooLarge = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && Reflect.get(error, 'code') === 'FST_REQ_FILE_TOO_LARGE';

/** El valor de un campo de texto del formulario multipart, o `undefined` si falta o es un archivo. */
const fieldValue = (fields: unknown, name: string): unknown => {
  if (typeof fields !== 'object' || fields === null) return undefined;
  const field: unknown = Reflect.get(fields, name);
  return typeof field === 'object' && field !== null ? Reflect.get(field, 'value') : undefined;
};

/** Importaciones y exportaciones en CSV. El negocio y la persona salen del token. */
export const createTransferRoutes =
  (deps: TransferDeps): RouteModule =>
  (app, kit) => {
    const actorOf = (auth: { tenantId: string; userId: string } | null): { tenantId: string; userId: string } => {
      if (!auth) throw unauthenticated();
      return { tenantId: auth.tenantId, userId: auth.userId };
    };

    kit.define(app, 'createExportJob', async (request, reply) => {
      const body: JsonResponse<'createExportJob', 202> = await createExport(deps, actorOf(request.auth), idempotencyKey(request.headers), request.body);
      return reply.code(202).send(body);
    });

    kit.define(app, 'listExportJobs', async (request) => {
      const body: JsonResponse<'listExportJobs', 200> = await listExports(deps, actorOf(request.auth).tenantId);
      return body;
    });

    kit.define(app, 'getExportJob', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'getExportJob', 200> = await getExport(deps, actorOf(request.auth).tenantId, id);
      return body;
    });

    kit.define(app, 'createImportJob', async (request, reply) => {
      const actor = actorOf(request.auth);
      const file = await request.file({ limits: { fileSize: TRANSFER_LIMITS.maxFileBytes } });
      if (!file) throw invalidFile('Adjunta un archivo CSV.');
      let bytes: Buffer;
      try {
        bytes = await file.toBuffer();
      } catch (error) {
        if (isTooLarge(error)) throw invalidFile('El archivo debe pesar máximo 5 MB. Divídelo e impórtalo por partes.');
        throw error;
      }
      const entity = entitySchema.safeParse(fieldValue(file.fields, 'entity'));
      if (!entity.success) throw validationFailed([{ field: 'entity', error: 'Indica qué vas a importar.' }]);
      const body: JsonResponse<'createImportJob', 202> = await createImport(deps, actor, {
        entity: entity.data,
        bytes,
        authorizationConfirmed: fieldValue(file.fields, 'authorizationConfirmed') === 'true',
      });
      return reply.code(202).send(body);
    });

    kit.define(app, 'listImportJobs', async (request) => {
      const body: JsonResponse<'listImportJobs', 200> = await listImports(deps, actorOf(request.auth).tenantId);
      return body;
    });

    kit.define(app, 'getImportJob', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'getImportJob', 200> = await getImport(deps, actorOf(request.auth).tenantId, id);
      return body;
    });

    kit.define(app, 'confirmImportJob', async (request, reply) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'confirmImportJob', 202> = await confirmImport(deps, actorOf(request.auth), id, idempotencyKey(request.headers));
      return reply.code(202).send(body);
    });
  };
