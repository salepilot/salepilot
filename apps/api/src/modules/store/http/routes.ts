import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import {
  getStoreConfig,
  getStoreProductById,
  getStoreProductBySlug,
  getStoreSuggestions,
  listStoreCategories,
  listStoreProducts,
} from '../application/publicUseCases.js';
import {
  getDeliveryOptions,
  getPaymentSettings,
  getPurchaseRules,
  getSettings,
  publishStore,
  unpublishStore,
  updateDeliveryOptions,
  updateManualPayments,
  updatePurchaseRules,
  updateSettings,
  type StoreDeps,
} from '../application/settingsUseCases.js';

const slugParams = z.object({ slug: z.string().min(1).max(200) });
const idParams = z.object({ id: z.string().min(1).max(200) });
const productsQuery = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  sort: z.enum(['price_asc', 'price_desc', 'newest', 'popular']).optional(),
  cursor: z.string().max(500).optional(),
});
const suggestionsQuery = z.object({ q: z.string() });

/**
 * Configuración de la tienda (panel) y lecturas públicas. Lo público toma el negocio del host de la petición
 * (`request.host`); lo del panel, del token. Nunca del cuerpo.
 */
export const createStoreRoutes =
  (deps: StoreDeps): RouteModule =>
  (app, kit) => {
    // ---- Panel ----
    kit.define(app, 'getStoreSettings', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'getStoreSettings', 200> = await getSettings(deps, request.auth.tenantId);
      return body;
    });

    kit.define(app, 'updateStoreSettings', async (request) => {
      if (!request.auth) throw unauthenticated();
      const input = request.body;
      const body: JsonResponse<'updateStoreSettings', 200> = await updateSettings(deps, request.auth.tenantId, {
        version: input.version,
        legalData: input.legalData,
        policies: input.policies,
        pqrChannelUrl: input.pqrChannelUrl,
        termsUrl: input.termsUrl,
        privacyUrl: input.privacyUrl,
        assistant: {
          enabled: input.assistantEnabled,
          displayName: input.assistantDisplayName ?? null,
          welcomeMessage: input.assistantWelcomeMessage ?? null,
          chatStyle: input.assistantChatStyle ?? 'classic',
          avatarUrl: input.assistantAvatarUrl ?? null,
        },
        legalReviewedDate: input.legalReviewedDate,
      });
      return body;
    });

    kit.define(app, 'publishStore', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'publishStore', 200> = await publishStore(deps, request.auth.tenantId);
      return body;
    });

    kit.define(app, 'unpublishStore', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'unpublishStore', 200> = await unpublishStore(deps, request.auth.tenantId);
      return body;
    });

    kit.define(app, 'getStorePurchaseRules', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'getStorePurchaseRules', 200> = await getPurchaseRules(deps, request.auth.tenantId);
      return body;
    });

    kit.define(app, 'updateStorePurchaseRules', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'updateStorePurchaseRules', 200> = await updatePurchaseRules(deps, request.auth.tenantId, request.body);
      return body;
    });

    kit.define(app, 'getStoreDeliveryOptions', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'getStoreDeliveryOptions', 200> = await getDeliveryOptions(deps, request.auth.tenantId);
      return body;
    });

    kit.define(app, 'updateStoreDeliveryOptions', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'updateStoreDeliveryOptions', 200> = await updateDeliveryOptions(deps, request.auth.tenantId, request.body);
      return body;
    });

    kit.define(app, 'getStorePayments', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'getStorePayments', 200> = await getPaymentSettings(deps, request.auth.tenantId);
      return body;
    });

    kit.define(app, 'updateManualPayments', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'updateManualPayments', 200> = await updateManualPayments(deps, request.auth.tenantId, request.body);
      return body;
    });

    // ---- Tienda pública ----
    kit.define(app, 'getStoreConfig', async (request) => {
      const body: JsonResponse<'getStoreConfig', 200> = await getStoreConfig(deps, request.host);
      return body;
    });

    kit.define(app, 'listStoreCategories', async (request) => {
      const body: JsonResponse<'listStoreCategories', 200> = await listStoreCategories(deps, request.host);
      return body;
    });

    kit.define(app, 'listStoreProducts', async (request) => {
      const query = productsQuery.parse(request.query);
      const body: JsonResponse<'listStoreProducts', 200> = await listStoreProducts(deps, request.host, query);
      return body;
    });

    kit.define(app, 'getStoreProductBySlug', async (request) => {
      const { slug } = slugParams.parse(request.params);
      const body: JsonResponse<'getStoreProductBySlug', 200> = await getStoreProductBySlug(deps, request.host, slug);
      return body;
    });

    kit.define(app, 'getStoreProductById', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'getStoreProductById', 200> = await getStoreProductById(deps, request.host, id);
      return body;
    });

    kit.define(app, 'getStoreSearchSuggestions', async (request) => {
      const { q } = suggestionsQuery.parse(request.query);
      const body: JsonResponse<'getStoreSearchSuggestions', 200> = await getStoreSuggestions(deps, request.host, q);
      return body;
    });
  };
