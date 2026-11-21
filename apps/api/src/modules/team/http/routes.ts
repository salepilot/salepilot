import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import type { Actor } from '../domain/types.js';
import {
  acceptInvitation,
  createInvitation,
  deleteMember,
  listInvitations,
  listMembers,
  resendInvitation,
  revokeInvitation,
  updateMember,
  type TeamDeps,
} from '../application/useCases.js';

const idParams = z.object({ id: z.string().min(1) });

export const createTeamRoutes =
  (deps: TeamDeps): RouteModule =>
  (app, kit) => {
    /** El negocio y la persona salen del token, nunca del cuerpo ni de la ruta. */
    const actorOf = (auth: { userId: string; tenantId: string } | null): Actor => {
      if (!auth) {
        throw unauthenticated();
      }
      return { userId: auth.userId, tenantId: auth.tenantId };
    };

    kit.define(app, 'listTeamMembers', async (request) => {
      const items = await listMembers(deps, actorOf(request.auth));
      // El equipo cabe en una página (lo acota el cupo del plan): no hay paginación todavía.
      const body: JsonResponse<'listTeamMembers', 200> = { items, nextCursor: null };
      return body;
    });

    kit.define(app, 'listTeamInvitations', async (request) => {
      const items = await listInvitations(deps, actorOf(request.auth));
      const body: JsonResponse<'listTeamInvitations', 200> = { items, nextCursor: null };
      return body;
    });

    kit.define(app, 'createTeamInvitation', async (request, reply) => {
      const created = await createInvitation(deps, actorOf(request.auth), request.body);
      const body: JsonResponse<'createTeamInvitation', 201> = created;
      return reply.code(201).send(body);
    });

    kit.define(app, 'acceptTeamInvitation', async (request) => {
      const accepted = await acceptInvitation(deps, actorOf(request.auth), request.body.invitationToken);
      const body: JsonResponse<'acceptTeamInvitation', 200> = accepted;
      return body;
    });

    kit.define(app, 'revokeTeamInvitation', async (request, reply) => {
      const { id } = idParams.parse(request.params);
      await revokeInvitation(deps, actorOf(request.auth), id);
      return reply.code(204).send();
    });

    kit.define(app, 'resendTeamInvitation', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'resendTeamInvitation', 200> = await resendInvitation(deps, actorOf(request.auth), id);
      return body;
    });

    kit.define(app, 'updateTeamMember', async (request) => {
      const { id } = idParams.parse(request.params);
      const { role, status, availability } = request.body;
      const body: JsonResponse<'updateTeamMember', 200> = await updateMember(deps, actorOf(request.auth), id, {
        role,
        status,
        availability,
      });
      return body;
    });

    kit.define(app, 'deleteTeamMember', async (request) => {
      const { id } = idParams.parse(request.params);
      await deleteMember(deps, actorOf(request.auth), id);
      const body: JsonResponse<'deleteTeamMember', 200> = { message: 'Miembro eliminado del equipo.' };
      return body;
    });
  };
