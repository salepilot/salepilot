import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import {
  createContact,
  eraseContactData,
  getContact,
  listContacts,
  updateContact,
  type ContactDeps,
} from '../application/useCases.js';

const idParams = z.object({ id: z.string().min(1).max(200) });
const listQuery = z.object({
  q: z.string().optional(),
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

/** Contactos del panel. El negocio sale del token, nunca del cuerpo. */
export const createContactRoutes =
  (deps: ContactDeps): RouteModule =>
  (app, kit) => {
    kit.define(app, 'listContacts', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'listContacts', 200> = await listContacts(deps, request.auth.tenantId, listQuery.parse(request.query));
      return body;
    });

    kit.define(app, 'createContact', async (request, reply) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'createContact', 201> = await createContact(deps, request.auth.tenantId, request.body);
      return reply.code(201).send(body);
    });

    kit.define(app, 'getContact', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'getContact', 200> = await getContact(deps, request.auth.tenantId, id);
      return body;
    });

    kit.define(app, 'updateContact', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'updateContact', 200> = await updateContact(deps, request.auth.tenantId, id, request.body);
      return body;
    });

    kit.define(app, 'eraseContactData', async (request, reply) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      await eraseContactData(deps, request.auth.tenantId, id);
      return reply.code(204).send();
    });
  };
