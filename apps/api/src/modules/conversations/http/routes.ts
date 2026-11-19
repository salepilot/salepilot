import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import {
  assignConversation,
  closeConversation,
  getConversation,
  listConversations,
  listMessages,
  releaseConversation,
  sendMessage,
  takeConversation,
  type Actor,
  type ConversationDeps,
} from '../application/useCases.js';
import { requestCallback } from '../application/callbacks.js';

const idParams = z.object({ id: z.string().min(1).max(200) });
const listQuery = z.object({
  status: z.enum(['bot_active', 'waiting_agent', 'agent_active', 'closed']).optional(),
  assignee: z.string().min(1).max(200).optional(),
  sort: z.enum(['newest', 'oldest']).optional(),
  // El validador del contrato ya convierte el texto en booleano; se aceptan los dos para no depender de ello.
  unreplied: z.union([z.boolean(), z.enum(['true', 'false']).transform((value) => value === 'true')]).optional(),
  q: z.string().max(200).optional(),
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
const messagesQuery = z.object({
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

/** Conversaciones del panel. El negocio y la persona salen del token, nunca del cuerpo ni de la ruta. */
export const createConversationRoutes =
  (deps: ConversationDeps): RouteModule =>
  (app, kit) => {
    const actorOf = (auth: { tenantId: string; userId: string; role: Actor['role'] } | null): Actor => {
      if (!auth) throw unauthenticated();
      return { tenantId: auth.tenantId, userId: auth.userId, role: auth.role };
    };

    kit.define(app, 'listConversations', async (request) => {
      const body: JsonResponse<'listConversations', 200> = await listConversations(deps, actorOf(request.auth), listQuery.parse(request.query));
      return body;
    });

    kit.define(app, 'getConversation', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'getConversation', 200> = await getConversation(deps, actorOf(request.auth), id);
      return body;
    });

    kit.define(app, 'listMessages', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'listMessages', 200> = await listMessages(deps, actorOf(request.auth), id, messagesQuery.parse(request.query));
      return body;
    });

    kit.define(app, 'createMessage', async (request, reply) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'createMessage', 201> = await sendMessage(deps, actorOf(request.auth), id, request.body);
      return reply.code(201).send(body);
    });

    kit.define(app, 'takeConversation', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'takeConversation', 200> = await takeConversation(deps, actorOf(request.auth), id);
      return body;
    });

    kit.define(app, 'updateConversationAssignment', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'updateConversationAssignment', 200> = await assignConversation(deps, actorOf(request.auth), id, request.body);
      return body;
    });

    kit.define(app, 'releaseConversation', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'releaseConversation', 200> = await releaseConversation(deps, actorOf(request.auth), id);
      return body;
    });

    // Idempotente por conversación: repetir la misma solicitud devuelve la existente (también 201, sin duplicar).
    kit.define(app, 'requestCallback', async (request, reply) => {
      const body: JsonResponse<'requestCallback', 201> = await requestCallback(deps, actorOf(request.auth), request.body);
      return reply.code(201).send(body);
    });

    kit.define(app, 'closeConversation', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'closeConversation', 200> = await closeConversation(deps, actorOf(request.auth), id);
      return body;
    });
  };
