import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import { getMetricsSummary, type MetricsDeps } from '../application/useCases.js';

const query = z.object({ range: z.enum(['7d', '30d', '90d']).default('7d') });

export const createMetricsRoutes =
  (deps: MetricsDeps): RouteModule =>
  (app, kit) => {
    kit.define(app, 'getMetricsSummary', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { range } = query.parse(request.query);
      const body: JsonResponse<'getMetricsSummary', 200> = await getMetricsSummary(deps, request.auth.tenantId, range);
      return body;
    });
  };
