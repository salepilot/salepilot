import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import { createOrderInvoice, createOrderShipment, type FulfilmentDeps } from '../application/fulfilment.js';
import {
  createCredentialsIntegration,
  createCustomWebhookIntegration,
  createIntegrationConnectSession,
  listIntegrations,
  updateCredentialsIntegration,
  updateCustomWebhookIntegration,
  updateIntegrationStatus,
  type Actor,
} from '../application/useCases.js';

const idParams = z.object({ id: z.string().min(1).max(200) });
const listQuery = z.object({ cursor: z.string().max(500).optional(), limit: z.coerce.number().int().min(1).max(100).optional() });
const fulfilmentBody = z.object({ integrationId: z.string().min(1).max(200).optional() }).strict().optional();

/** Integraciones del negocio y operaciones de guía y factura. El negocio y la persona salen del token, nunca del cuerpo ni de la ruta. */
export const createIntegrationRoutes =
  (deps: FulfilmentDeps): RouteModule =>
  (app, kit) => {
    const actorOf = (auth: { tenantId: string; userId: string } | null): Actor => {
      if (!auth) throw unauthenticated();
      return { tenantId: auth.tenantId, userId: auth.userId };
    };

    kit.define(app, 'listIntegrations', async (request) => {
      const body: JsonResponse<'listIntegrations', 200> = await listIntegrations(deps, actorOf(request.auth).tenantId, listQuery.parse(request.query));
      return body;
    });

    kit.define(app, 'createIntegrationConnectSession', async (request) => createIntegrationConnectSession(deps, actorOf(request.auth), request.body));

    kit.define(app, 'createCustomWebhookIntegration', async (request, reply) => {
      const body: JsonResponse<'createCustomWebhookIntegration', 201> = await createCustomWebhookIntegration(deps, actorOf(request.auth), request.body);
      return reply.code(201).send(body);
    });

    kit.define(app, 'updateCustomWebhookIntegration', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'updateCustomWebhookIntegration', 200> = await updateCustomWebhookIntegration(deps, actorOf(request.auth), id, request.body);
      return body;
    });

    kit.define(app, 'createCredentialsIntegration', async (request, reply) => {
      const body: JsonResponse<'createCredentialsIntegration', 201> = await createCredentialsIntegration(deps, actorOf(request.auth), request.body);
      return reply.code(201).send(body);
    });

    kit.define(app, 'updateCredentialsIntegration', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'updateCredentialsIntegration', 200> = await updateCredentialsIntegration(deps, actorOf(request.auth), id, request.body);
      return body;
    });

    kit.define(app, 'updateIntegration', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'updateIntegration', 200> = await updateIntegrationStatus(deps, actorOf(request.auth), id, request.body);
      return body;
    });

    kit.define(app, 'createOrderShipment', async (request, reply) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'createOrderShipment', 201> = await createOrderShipment(deps, actorOf(request.auth), id, fulfilmentBody.parse(request.body) ?? {});
      return reply.code(201).send(body);
    });

    kit.define(app, 'createOrderInvoice', async (request, reply) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'createOrderInvoice', 201> = await createOrderInvoice(deps, actorOf(request.auth), id, fulfilmentBody.parse(request.body) ?? {});
      return reply.code(201).send(body);
    });
  };
