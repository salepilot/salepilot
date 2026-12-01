import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import { getProfile, getProgress, updateProfile, updateStep, type OnboardingDeps } from '../application/useCases.js';

const stepParams = z.object({ id: z.string().min(1).max(100) });

/** Perfil inicial y lista de activación del negocio. El negocio sale del token. */
export const createOnboardingRoutes =
  (deps: OnboardingDeps): RouteModule =>
  (app, kit) => {
    kit.define(app, 'getOnboardingProfile', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'getOnboardingProfile', 200> = await getProfile(deps, request.auth.tenantId);
      return body;
    });

    kit.define(app, 'updateOnboardingProfile', async (request, reply) => {
      if (!request.auth) throw unauthenticated();
      await updateProfile(deps, request.auth.tenantId, request.body);
      return reply.code(204).send();
    });

    kit.define(app, 'getOnboardingProgress', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'getOnboardingProgress', 200> = await getProgress(deps, request.auth.tenantId);
      return body;
    });

    kit.define(app, 'updateOnboardingStep', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { id } = stepParams.parse(request.params);
      const body: JsonResponse<'updateOnboardingStep', 200> = await updateStep(deps, request.auth.tenantId, id, request.body.completed);
      return body;
    });
  };
