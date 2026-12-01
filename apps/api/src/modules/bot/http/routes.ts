import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import {
  getBotConfig,
  getBotConfigDraft,
  getBotConfigGuidance,
  getBotMetrics,
  getBotStatus,
  listBotConfigVersions,
  publishBotConfig,
  replaceBotConfig,
  restoreBotConfigVersion,
  saveBotConfigDraft,
  setBotConfigGuidance,
  setBotStatus,
  suggestBotConfig,
  type Actor,
  type BotDeps,
} from '../application/useCases.js';
import { simulateBotReply } from '../application/simulate.js';

const versionParams = z.object({ versionId: z.string().min(1).max(200) });
const metricsQuery = z.object({ range: z.enum(['7d', '30d', '90d']).optional() });

/** Bot del negocio. El negocio y la persona salen del token, nunca del cuerpo ni de la ruta. */
export const createBotRoutes =
  (deps: BotDeps): RouteModule =>
  (app, kit) => {
    const actorOf = (auth: { tenantId: string; userId: string } | null): Actor => {
      if (!auth) throw unauthenticated();
      return { tenantId: auth.tenantId, userId: auth.userId };
    };

    kit.define(app, 'getBotConfig', async (request) => {
      const body: JsonResponse<'getBotConfig', 200> = await getBotConfig(deps, actorOf(request.auth).tenantId);
      return body;
    });

    kit.define(app, 'updateBotConfig', async (request, reply) => {
      const header = request.headers['if-match'];
      const body: JsonResponse<'updateBotConfig', 200> = await replaceBotConfig(deps, actorOf(request.auth), {
        config: request.body,
        ifMatch: typeof header === 'string' ? header : undefined,
      });
      return reply.header('etag', `"${body.etag ?? `v${body.version}`}"`).send(body);
    });

    kit.define(app, 'getBotConfigDraft', async (request) => {
      const body: JsonResponse<'getBotConfigDraft', 200> = await getBotConfigDraft(deps, actorOf(request.auth).tenantId);
      return body;
    });

    kit.define(app, 'updateBotConfigDraft', async (request) => {
      const body: JsonResponse<'updateBotConfigDraft', 200> = await saveBotConfigDraft(deps, actorOf(request.auth), request.body);
      return body;
    });

    kit.define(app, 'publishBotConfig', async (request) => {
      const body: JsonResponse<'publishBotConfig', 200> = await publishBotConfig(deps, actorOf(request.auth));
      return body;
    });

    kit.define(app, 'listBotConfigVersions', async (request) => {
      const body: JsonResponse<'listBotConfigVersions', 200> = await listBotConfigVersions(deps, actorOf(request.auth).tenantId);
      return body;
    });

    kit.define(app, 'restoreBotConfigVersion', async (request) => {
      const { versionId } = versionParams.parse(request.params);
      const body: JsonResponse<'restoreBotConfigVersion', 200> = await restoreBotConfigVersion(deps, actorOf(request.auth), versionId, request.body);
      return body;
    });

    kit.define(app, 'getBotConfigGuidance', async (request) => {
      const body: JsonResponse<'getBotConfigGuidance', 200> = await getBotConfigGuidance(deps, actorOf(request.auth));
      return body;
    });

    kit.define(app, 'updateBotConfigGuidance', async (request) => {
      const body: JsonResponse<'updateBotConfigGuidance', 200> = await setBotConfigGuidance(deps, actorOf(request.auth), request.body);
      return body;
    });

    kit.define(app, 'suggestBotConfig', async (request) => {
      const body: JsonResponse<'suggestBotConfig', 200> = await suggestBotConfig(deps, actorOf(request.auth), request.body);
      return body;
    });

    kit.define(app, 'simulateBotReply', async (request) => {
      const body: JsonResponse<'simulateBotReply', 200> = await simulateBotReply(deps, actorOf(request.auth), request.body);
      return body;
    });

    kit.define(app, 'getBotStatus', async (request) => {
      const body: JsonResponse<'getBotStatus', 200> = await getBotStatus(deps, actorOf(request.auth).tenantId);
      return body;
    });

    kit.define(app, 'updateBotStatus', async (request) => {
      const body: JsonResponse<'updateBotStatus', 200> = await setBotStatus(deps, actorOf(request.auth), request.body.status);
      return body;
    });

    kit.define(app, 'getBotMetrics', async (request) => {
      const { range } = metricsQuery.parse(request.query);
      const body: JsonResponse<'getBotMetrics', 200> = await getBotMetrics(deps, actorOf(request.auth).tenantId, range ?? '7d');
      return body;
    });
  };
