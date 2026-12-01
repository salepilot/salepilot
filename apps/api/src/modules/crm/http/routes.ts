import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import { getOpportunity, listOpportunities, markLost, type CrmDeps } from '../application/useCases.js';

const idParams = z.object({ id: z.string().min(1).max(200) });
const listQuery = z.object({
  status: z.enum(['new', 'active', 'won', 'lost']).optional(),
  intent: z.enum(['catalog', 'shipping', 'payment', 'complaint', 'other']).optional(),
  conversationId: z.string().max(200).optional(),
  q: z.string().max(100).optional(),
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

/** Pipeline del panel. El negocio sale del token. */
export const createCrmRoutes =
  (deps: CrmDeps): RouteModule =>
  (app, kit) => {
    kit.define(app, 'listOpportunities', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'listOpportunities', 200> = await listOpportunities(deps, request.auth.tenantId, listQuery.parse(request.query));
      return body;
    });

    kit.define(app, 'getOpportunity', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'getOpportunity', 200> = await getOpportunity(deps, request.auth.tenantId, id);
      return body;
    });

    kit.define(app, 'updateOpportunityStatus', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'updateOpportunityStatus', 200> = await markLost(deps, request.auth, id);
      return body;
    });
  };
