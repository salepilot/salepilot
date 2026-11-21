import type { FastifyInstance } from 'fastify';
import type { AppConfig } from './config/env.js';
import { buildServer } from './http/server.js';
import { registerLocalMediaRoute } from './infrastructure/files/mediaRoute.js';
import type { MongoConnection } from './infrastructure/mongo/client.js';
import type { ConversationDeps } from './modules/conversations/application/useCases.js';
import { composeAccess } from './compose/access.js';
import { composeCommerce } from './compose/commerce.js';
import { composeControlPlane } from './compose/controlPlane.js';
import { ensureAllIndexes } from './compose/indexes.js';
import { registerJobs } from './compose/jobs.js';
import { composeMessaging } from './compose/messaging.js';
import { createPlatform } from './compose/platform.js';
import { composeStorefront } from './compose/storefront.js';
import type { ComposeOverrides } from './compose/helpers.js';

export type { ComposeOverrides } from './compose/helpers.js';

/** Raíz de composición: orquesta los módulos de `compose/`, que son los únicos que conocen las implementaciones concretas de cada puerto. */
export const composeApp = async (
  config: AppConfig,
  mongo: MongoConnection,
  overrides: ComposeOverrides = {},
): Promise<FastifyInstance> => {
  await ensureAllIndexes(mongo);
  const platform = await createPlatform(config, mongo, overrides);
  const access = await composeAccess(platform);
  const storefront = composeStorefront(platform, access);
  // Pedidos usa la conversación de origen y los avisos; conversaciones usa contactos. El cierre corre ya con todo armado.
  let conversationDeps: ConversationDeps | null = null;
  const conversation = (): ConversationDeps => {
    if (conversationDeps === null) throw new Error('Las conversaciones aún no están armadas.');
    return conversationDeps;
  };
  const commerce = composeCommerce(platform, access, storefront, conversation);
  const messaging = composeMessaging(platform, access, commerce.contactDeps);
  conversationDeps = messaging.conversationDeps;
  const cpRoutes = await composeControlPlane(platform);

  const app = buildServer({
    config,
    silent: overrides.silent,
    isReady: mongo.ping,
    contract: {
      kit: platform.kit,
      modules: [
        access.authRoutes,
        access.teamRoutes,
        access.plansRoutes,
        storefront.catalogRoutes,
        storefront.storeRoutes,
        commerce.cartRoutes,
        commerce.contactRoutes,
        commerce.orderRoutes,
        commerce.paymentRoutes,
        messaging.conversationRoutes,
        messaging.panelEventsRoutes,
        messaging.channelRoutes,
        messaging.botRoutes,
        cpRoutes,
      ],
    },
  });
  if (!overrides.files && config.FILE_STORAGE_PROVIDER === 'local') {
    registerLocalMediaRoute(app, config.FILE_LOCAL_DIR);
  }
  registerJobs(app, platform, commerce.paymentDeps);
  return app;
};
