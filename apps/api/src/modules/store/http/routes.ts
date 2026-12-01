import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { invalidFile, unauthenticated, validationFailed } from '../../../shared/errors.js';
import {
  getAppearanceGuidance,
  listAppearanceImages,
  listAppearanceVersions,
  publishAppearance,
  restoreAppearanceVersion,
  rutReadUrl,
  saveAppearanceDraft,
  setAppearanceGuidance,
  suggestAppearance,
  uploadAppearanceImage,
  uploadRut,
} from '../application/appearanceUseCases.js';
import { listExtensions, listPublicExtensions, setExtension } from '../application/extensionUseCases.js';
import { listPolicyVersions, restorePolicyVersion, updatePolicy, updatePolicyLinks } from '../application/policyUseCases.js';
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
const versionParams = z.object({ versionId: z.string().min(1).max(200) });
const IMAGE_KINDS = ['logo', 'hero', 'story', 'partner', 'banner'] as const;
const imageKind = z.enum(IMAGE_KINDS);
const policyParams = z.object({
  key: z.enum(['terms', 'privacy', 'shipping', 'returns', 'warranty', 'rightOfWithdrawal', 'paymentReversal', 'pqr']),
});
const extensionParams = z.object({ extensionId: z.string().min(1).max(200) });

const isTooLarge = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && Reflect.get(error, 'code') === 'FST_REQ_FILE_TOO_LARGE';

/** El valor de un campo de texto del formulario multipart, o `undefined` si falta o es un archivo. */
const fieldValue = (fields: unknown, name: string): unknown => {
  if (typeof fields !== 'object' || fields === null) return undefined;
  const field: unknown = Reflect.get(fields, name);
  return typeof field === 'object' && field !== null ? Reflect.get(field, 'value') : undefined;
};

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
        ...(input.policiesVersion !== undefined ? { policiesVersion: input.policiesVersion } : {}),
      }, request.auth.userId);
      return body;
    });

    // ---- Apariencia, imágenes, RUT y recorrido de ayuda (panel) ----
    const actorOf = (auth: { userId: string; tenantId: string } | null): { tenantId: string; userId: string } => {
      if (!auth) throw unauthenticated();
      return { tenantId: auth.tenantId, userId: auth.userId };
    };

    kit.define(app, 'updateStoreAppearance', async (request) => {
      const body: JsonResponse<'updateStoreAppearance', 200> = await saveAppearanceDraft(deps, actorOf(request.auth), request.body);
      return body;
    });

    kit.define(app, 'publishStoreAppearance', async (request) => {
      const body: JsonResponse<'publishStoreAppearance', 200> = await publishAppearance(deps, actorOf(request.auth));
      return body;
    });

    kit.define(app, 'listStoreAppearanceVersions', async (request) => {
      const body: JsonResponse<'listStoreAppearanceVersions', 200> = await listAppearanceVersions(deps, actorOf(request.auth).tenantId);
      return body;
    });

    kit.define(app, 'restoreStoreAppearanceVersion', async (request) => {
      const { versionId } = versionParams.parse(request.params);
      const body: JsonResponse<'restoreStoreAppearanceVersion', 200> = await restoreAppearanceVersion(deps, actorOf(request.auth), versionId, request.body);
      return body;
    });

    kit.define(app, 'getAppearanceGuidance', async (request) => {
      const body: JsonResponse<'getAppearanceGuidance', 200> = await getAppearanceGuidance(deps, actorOf(request.auth));
      return body;
    });

    kit.define(app, 'updateAppearanceGuidance', async (request) => {
      const body: JsonResponse<'updateAppearanceGuidance', 200> = await setAppearanceGuidance(deps, actorOf(request.auth), request.body);
      return body;
    });

    kit.define(app, 'suggestStoreAppearance', async (request) => {
      const body: JsonResponse<'suggestStoreAppearance', 200> = await suggestAppearance(deps, actorOf(request.auth), request.body);
      return body;
    });

    kit.define(app, 'listStoreAppearanceImages', async (request) => {
      const body: JsonResponse<'listStoreAppearanceImages', 200> = await listAppearanceImages(deps, actorOf(request.auth).tenantId);
      return body;
    });

    kit.define(app, 'uploadStoreAppearanceImage', async (request) => {
      const actor = actorOf(request.auth);
      const file = await request.file();
      if (!file) throw invalidFile('Adjunta una imagen.');
      let bytes: Buffer;
      try {
        bytes = await file.toBuffer();
      } catch (error) {
        if (isTooLarge(error)) throw invalidFile('La imagen debe pesar máximo 2 MB.');
        throw error;
      }
      // `kind` es obligatorio en el contrato: se valida aunque la imagen se procese igual para todos los usos.
      const kind = imageKind.safeParse(fieldValue(file.fields, 'kind'));
      if (!kind.success) throw validationFailed([{ field: 'kind', error: 'Indica para qué es la imagen.' }]);
      const body: JsonResponse<'uploadStoreAppearanceImage', 200> = await uploadAppearanceImage(deps, actor, { bytes, fileName: file.filename });
      return body;
    });

    kit.define(app, 'uploadStoreRut', async (request) => {
      const actor = actorOf(request.auth);
      const file = await request.file();
      if (!file) throw invalidFile('Adjunta el RUT.');
      let bytes: Buffer;
      try {
        bytes = await file.toBuffer();
      } catch (error) {
        if (isTooLarge(error)) throw invalidFile('El RUT debe pesar máximo 512 KB.');
        throw error;
      }
      const body: JsonResponse<'uploadStoreRut', 200> = await uploadRut(deps, actor, { bytes, fileName: file.filename });
      return body;
    });

    kit.define(app, 'downloadStoreRut', async (request, reply) => {
      const url = await rutReadUrl(deps, actorOf(request.auth).tenantId);
      // Documento tributario: la dirección es temporal y no se guarda en cachés compartidas.
      return reply.header('cache-control', 'no-store').redirect(url, 302);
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

    // ---- Políticas y extensiones ----
    kit.define(app, 'updateStorePolicy', async (request) => {
      const { key } = policyParams.parse(request.params);
      const body: JsonResponse<'updateStorePolicy', 200> = await updatePolicy(deps, actorOf(request.auth), key, request.body);
      return body;
    });

    kit.define(app, 'updateStorePolicyLinks', async (request) => {
      const body: JsonResponse<'updateStorePolicyLinks', 200> = await updatePolicyLinks(deps, actorOf(request.auth).tenantId, request.body);
      return body;
    });

    kit.define(app, 'listStorePolicyVersions', async (request) => {
      const body: JsonResponse<'listStorePolicyVersions', 200> = await listPolicyVersions(deps, actorOf(request.auth).tenantId);
      return body;
    });

    kit.define(app, 'restoreStorePolicyVersion', async (request) => {
      const { versionId } = versionParams.parse(request.params);
      const body: JsonResponse<'restoreStorePolicyVersion', 200> = await restorePolicyVersion(deps, actorOf(request.auth), versionId, request.body);
      return body;
    });

    kit.define(app, 'listStoreExtensions', async (request) => {
      const body: JsonResponse<'listStoreExtensions', 200> = await listExtensions(deps, actorOf(request.auth).tenantId);
      return body;
    });

    kit.define(app, 'updateStoreExtension', async (request) => {
      const { extensionId } = extensionParams.parse(request.params);
      const body: JsonResponse<'updateStoreExtension', 200> = await setExtension(deps, actorOf(request.auth).tenantId, extensionId, request.body.enabled);
      return body;
    });

    // ---- Tienda pública ----
    kit.define(app, 'listPublicStoreExtensions', async (request) => {
      const body: JsonResponse<'listPublicStoreExtensions', 200> = await listPublicExtensions(deps, request.host);
      return body;
    });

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
