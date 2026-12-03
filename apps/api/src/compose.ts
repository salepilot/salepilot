import { newId } from './shared/ids.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppConfig } from './config/env.js';
import { loadContract } from './http/contract/loader.js';
import { createRouteKit } from './http/contract/routeKit.js';
import { buildServer } from './http/server.js';
import type { MongoConnection } from './infrastructure/mongo/client.js';
import type { CaptchaPort, MailPort } from './modules/auth/application/otpPorts.js';
import type { Clock } from './modules/auth/application/ports.js';
import { createAuthRoutes } from './modules/auth/http/routes.js';
import {
  createLogMailAdapter,
  createOffCaptchaAdapter,
  createResendMailAdapter,
  createTurnstileAdapter,
} from './modules/auth/infrastructure/adapters.js';
import { createCpRoutes } from './modules/controlplane/http/routes.js';
import { createCpAccessTokens } from './modules/controlplane/infrastructure/cpTokens.js';
import { createMongoHealthProbe, createMongoMetricsStore } from './modules/controlplane/infrastructure/mongoMetricsStore.js';
import { createPriceSource } from './modules/controlplane/infrastructure/priceSource.js';
import {
  createMongoAbuseStore,
  createMongoPlanImpact,
  createMongoPlansStore,
  createMongoPrivacyStore,
  createMongoSandboxTenantStore,
  createMongoSupportStore,
  createMongoTenantOverview,
  createMongoWebhookFailureStore,
} from './modules/controlplane/infrastructure/mongoPlatformStores.js';
import { isGatewayManaged, resetSandbox, sandboxStateOf, setSandboxState } from './modules/plans/application/sandboxService.js';
import { createRequestObserver } from './modules/controlplane/infrastructure/requestObserver.js';
import { createMongoTenantStore } from './modules/controlplane/infrastructure/mongoTenantStore.js';
import {
  createHealthChecks,
  createMongoDesignStore,
  createMongoBannerStore,
  createMongoFlagStore,
  createMongoPricingStore,
  createMongoPromotionStore,
  createMongoHandoffStore,
  createMongoImpersonationStore,
  createMongoSandboxStore,
  createMongoUserStore,
  ensureControlPlaneAdminIndexes,
} from './modules/controlplane/infrastructure/mongoAdminStores.js';
import {
  createMongoAuditStore,
  createMongoCpAccountStore,
  createMongoCpSessionStore,
  createMongoIdempotencyStore,
  createMongoMfaChallengeStore,
  ensureControlPlaneIndexes,
} from './modules/controlplane/infrastructure/mongoControlPlaneStore.js';
import {
  createAccessTokenService,
  createPasswordHasher,
  createRefreshTokenFactory,
} from './modules/auth/infrastructure/crypto.js';
import {
  createMongoAuthStore,
  createMongoMembershipCheck,
  createMongoOnboardingStatus,
  ensureAuthIndexes,
} from './modules/auth/infrastructure/mongoAuthStore.js';
import {
  createMongoLoginAttemptStore,
  ensureLoginAttemptIndexes,
} from './modules/auth/infrastructure/mongoLoginAttemptStore.js';
import { createMongoCodeStore, ensureCodeIndexes } from './modules/auth/infrastructure/mongoCodeStore.js';
import { createMongoSignupStore, ensureSignupIndexes } from './modules/auth/infrastructure/mongoSignupStore.js';
import { createCodeCrypto } from './modules/auth/infrastructure/otpCrypto.js';
import type { GoogleIdentityPort } from './modules/auth/application/identityPorts.js';
import { PASSKEY_POLICY } from './modules/auth/domain/identityPolicy.js';
import { createGoogleIdentity, createUnconfiguredGoogle } from './modules/auth/infrastructure/googleIdentity.js';
import { createIdentityCrypto } from './modules/auth/infrastructure/identityCrypto.js';
import { createMfaCrypto } from './modules/auth/infrastructure/mfaCrypto.js';
import { createMongoLoginChallengeStore, createMongoMfaStore, ensureMfaIndexes } from './modules/auth/infrastructure/mongoMfaStore.js';
import { createMongoOAuthStateStore, ensureOAuthStateIndexes } from './modules/auth/infrastructure/mongoOAuthStateStore.js';
import { createMongoChallengeStore, createMongoPasskeyStore, ensurePasskeyIndexes } from './modules/auth/infrastructure/mongoPasskeyStore.js';
import { createSimpleWebAuthn } from './modules/auth/infrastructure/simpleWebAuthn.js';
import type { ChannelDeps } from './modules/channels/application/useCases.js';
import type { MetaWebhookDeps } from './modules/channels/application/metaWebhook.js';
import { sendThroughChannel } from './modules/channels/application/outbound.js';
import { createChannelRoutes } from './modules/channels/http/routes.js';
import { createMetaGraph } from './modules/channels/infrastructure/metaGraph.js';
import { createMongoChannelStore, createMongoConnectSessionStore, ensureChannelIndexes } from './modules/channels/infrastructure/mongoChannelStore.js';
import { createStoreRoutes } from './modules/store/http/routes.js';
import { getStoreConfig, resolvePublishedStore } from './modules/store/application/publicUseCases.js';
import { RECEIPT_RATE_LIMITS, composeOrderReceipt } from './modules/cart/domain/receipt.js';
import type { CartDeps } from './modules/cart/application/cartUseCases.js';
import { createCartRoutes } from './modules/cart/http/routes.js';
import { createMongoCartStore, ensureCartIndexes } from './modules/cart/infrastructure/mongoCartStore.js';
import { createMongoCheckoutStore, ensureCheckoutIndexes } from './modules/cart/infrastructure/mongoCheckoutStore.js';
import type { ContactDeps } from './modules/contacts/application/useCases.js';
import { findOrCreateContact } from './modules/contacts/application/useCases.js';
import { applyDeliveryStatus, applyReadReceipt, anonymizeContactConversations, originConversationOf, postSystemNotice, receiveInbound } from './modules/conversations/application/useCases.js';
import { expireInboundMedia } from './modules/conversations/application/mediaRetention.js';
import { BOT_RECOVER_AFTER_MINUTES, BOT_RECOVER_BATCH, MEDIA_FOLDER, MEDIA_RETENTION_DAYS } from './modules/conversations/domain/rules.js';
import type { InboundExtrasDeps } from './modules/channels/application/inboundExtras.js';
import type { ConversationDeps } from './modules/conversations/application/useCases.js';
import { createBotRoutes } from './modules/bot/http/routes.js';
import { botMode, type BotDeps } from './modules/bot/application/useCases.js';
import { isTeamAvailable, runBotForConversation } from './modules/bot/application/responder.js';
import { createCatalogLookup } from './modules/bot/infrastructure/catalogLookup.js';
import { createGeminiAdapter, createUnconfiguredLlm } from './infrastructure/llm/geminiAdapter.js';
import type { LlmPort } from './shared/llm/llmPort.js';
import { createMongoAiUsageStore, ensureAiUsageIndexes } from './modules/plans/infrastructure/mongoAiUsageStore.js';
import { claimBotTurn, handoffByBot, loadBotContext, markBotSeen, releaseBotTurn, replyAsBot } from './modules/conversations/application/handoff.js';
import { createMongoCallbackStore, ensureCallbackIndexes } from './modules/conversations/infrastructure/mongoCallbackStore.js';
import { createIntegrationRoutes } from './modules/integrations/http/routes.js';
import type { FulfilmentDeps } from './modules/integrations/application/fulfilment.js';
import { dispatchWebhookEvent, type WebhookDeps } from './modules/integrations/application/webhookDispatch.js';
import type { HostResolver } from './modules/integrations/application/ports.js';
import { createMongoFulfilmentClaims, createMongoIntegrationStore, ensureIntegrationIndexes } from './modules/integrations/infrastructure/mongoIntegrationStore.js';
import { createProviderGateways } from './modules/integrations/infrastructure/providerGateways.js';
import { createDnsResolver, createWebhookTransport } from './modules/integrations/infrastructure/network.js';
import { createMongoBotStore, ensureBotIndexes } from './modules/bot/infrastructure/mongoBotStore.js';
import { createMongoConversationStore, ensureConversationIndexes } from './modules/conversations/infrastructure/mongoConversationStore.js';
import { createEventBus, type EventBus } from './modules/conversations/infrastructure/eventBus.js';
import { createConversationRoutes } from './modules/conversations/http/routes.js';
import { createPanelEventsRoutes } from './modules/conversations/http/events.js';
import { createContactRoutes } from './modules/contacts/http/routes.js';
import { createMongoContactStore, ensureContactIndexes } from './modules/contacts/infrastructure/mongoContactStore.js';
import { applyOrderRefund, applyPaymentOutcome, attachInvoice, attachShipment, cancelUnpaidOrders, findOrderByCheckout, findOrderRecord, getOrder, getPaymentReference, placeOrder, type OrderDeps } from './modules/orders/application/useCases.js';
import { createOrderRoutes } from './modules/orders/http/routes.js';
import { createOrderAccess } from './modules/orders/infrastructure/orderAccess.js';
import { createMongoOrderStore, ensureOrderIndexes } from './modules/orders/infrastructure/mongoOrderStore.js';
import { createMongoStockLedger } from './modules/catalog/infrastructure/mongoStockLedger.js';
import { createMongoRateLimiter, ensureRateLimitIndexes } from './infrastructure/rateLimit/mongoRateLimiter.js';
import { enforceRateLimit } from './shared/rateLimit/rateLimiter.js';
import { getPaymentSettings, revertIfNoPaymentMethod, type StoreDeps } from './modules/store/application/settingsUseCases.js';
import { REFUND_RATE_LIMIT, WEBHOOK_RATE_LIMIT } from './modules/payments/domain/rules.js';
import { PUBLIC_ROUTES_RATE_LIMIT } from './http/publicLimit.js';
import { BOT_CONTACT_TURN_RATE_LIMIT, BOT_SIMULATION_RATE_LIMIT } from './modules/bot/domain/rules.js';
import { closeOrderAttempts, unresolvedPaymentAlert, expireStaleAttempts, hasConnectedGateway, hostedPaymentUrl, listProviderViews, verifyConnectedProviders, type PaymentDeps } from './modules/payments/application/useCases.js';
import { createPaymentRoutes } from './modules/payments/http/routes.js';
import { createMongoAttemptStore, createMongoIncidentStore, createMongoProviderStore, createMongoRefundStore, ensurePaymentIndexes } from './modules/payments/infrastructure/mongoPaymentStore.js';
import { createWompiGateway } from './modules/payments/infrastructure/wompiGateway.js';
import { createFieldCipherFromConfig } from './infrastructure/crypto/cipherFromConfig.js';
import { AppError, ERROR_CODES, notFound } from './shared/errors.js';
import type { FeatureKey } from './modules/plans/domain/catalog.js';
import { createFlagReader } from './modules/controlplane/infrastructure/flagReader.js';
import { createSandboxGate } from './modules/controlplane/infrastructure/sandboxGate.js';
import type { FlagKey } from './shared/flags.js';
import { createMongoStoreSettingsStore, ensureStoreSettingsIndexes } from './modules/store/infrastructure/mongoStoreSettingsStore.js';
import { createMongoAppearanceStore, ensureAppearanceIndexes } from './modules/store/infrastructure/mongoAppearanceStore.js';
import { createMongoPolicyVersionStore, ensurePolicyVersionIndexes } from './modules/store/infrastructure/mongoPolicyVersionStore.js';
import { EXTENSION_REGISTRY, type ExtensionDefinition } from './modules/store/domain/extensions.js';
import { createMetricsRoutes } from './modules/metrics/http/routes.js';
import { createMongoMetricsSource } from './modules/metrics/infrastructure/mongoMetricsSource.js';
import { createOnboardingRoutes } from './modules/onboarding/http/routes.js';
import { createMongoOnboardingStore } from './modules/onboarding/infrastructure/mongoOnboardingStore.js';
import type { BookingDeps, ServiceProduct } from './modules/bookings/application/ports.js';
import { bookableIds, bookingInfo, expireOffers } from './modules/bookings/application/storeUseCases.js';
import { createBookingPanelRoutes } from './modules/bookings/http/panelRoutes.js';
import { createBookingStoreRoutes } from './modules/bookings/http/storeRoutes.js';
import { BOOKING_RATE_LIMITS } from './modules/bookings/domain/rules.js';
import { createBookingAccess } from './modules/bookings/infrastructure/bookingAccess.js';
import { createMongoBookingStore, ensureBookingIndexes } from './modules/bookings/infrastructure/mongoBookingStore.js';
import { monthStart } from './modules/bookings/domain/time.js';
import { createCatalogEntity } from './modules/transfers/application/catalogEntity.js';
import { createContactsEntity } from './modules/transfers/application/contactsEntity.js';
import { createOrdersEntity } from './modules/transfers/application/ordersEntity.js';
import type { TransferDeps } from './modules/transfers/application/ports.js';
import { resumeStuckTransfers } from './modules/transfers/application/useCases.js';
import { createTransferRoutes } from './modules/transfers/http/routes.js';
import { createDownloadLinks, registerDownloadRoute } from './modules/transfers/infrastructure/downloadLinks.js';
import { createMongoTransferStore, ensureTransferIndexes } from './modules/transfers/infrastructure/mongoTransferStore.js';
import { createProduct, productProblems, type CatalogDeps } from './modules/catalog/application/useCases.js';
import type { ProductRecord } from './modules/catalog/domain/types.js';
import { importContact } from './modules/contacts/application/useCases.js';
import { normalizeText } from './modules/contacts/domain/rules.js';
import { importOrder, refreshContactTotals } from './modules/orders/application/useCases.js';
import { createAssistantRoutes } from './modules/assistant/http/routes.js';
import {
  findVisitorConversation,
  openVisitorConversation,
  recentMessage,
  receiveVisitorMessage,
  repliesAfter,
  requestVisitorHandoff,
} from './modules/conversations/application/visitor.js';
import type { CrmDeps, OpportunitySource } from './modules/crm/application/useCases.js';
import { createCrmRoutes } from './modules/crm/http/routes.js';
import { createMongoLostStore } from './modules/crm/infrastructure/mongoLostStore.js';
import type { ConversationRecord } from './modules/conversations/domain/types.js';
import { createMongoStorefrontReader } from './modules/catalog/infrastructure/mongoStorefrontReader.js';
import { createInvitationGateway } from './modules/team/application/gateway.js';
import { createTeamRoutes } from './modules/team/http/routes.js';
import { createFetchHttpClient } from './infrastructure/http/fetchHttpClient.js';
import { createR2FileStorage } from './infrastructure/files/r2FileStorage.js';
import { ensureJobIndexes, createJobSystem } from './infrastructure/jobs/jobSystem.js';
import { registerInternalRoutes } from './infrastructure/jobs/internalRoutes.js';
import { createLocalFileStorage } from './infrastructure/files/localFileStorage.js';
import { createImageUploader } from './infrastructure/files/imageUploader.js';
import { registerLocalMediaRoute } from './infrastructure/files/mediaRoute.js';
import type { FileStorage } from './shared/files/storage.js';
import type { HttpClient } from './shared/http/httpClient.js';
import { cleanupOrphanImages } from './modules/catalog/application/orphanImages.js';
import { createCatalogRoutes } from './modules/catalog/http/routes.js';
import { createHtmlSanitizer } from './modules/catalog/infrastructure/htmlSanitizer.js';
import { createMongoImageReferences, createMongoProductStore, ensureCatalogProductIndexes } from './modules/catalog/infrastructure/mongoProductStore.js';
import { createMongoTaxonomyStore, ensureCatalogTaxonomyIndexes } from './modules/catalog/infrastructure/mongoTaxonomyStore.js';
import { createSubscriptionGateway } from './modules/plans/application/gateway.js';
import { defaultEntitlements, defaultPriceBook, FEATURE_KEYS, LIMIT_KEYS, PLAN_CATALOG, PLAN_IDS, type PriceBook } from './modules/plans/domain/catalog.js';
import { billingOverview, extendTrial, grantQuota, revokeQuota, setManualPlan, type BillingAdminDeps } from './modules/plans/application/adminService.js';
import { createEntitlementGuards, type EntitlementGuards, type PlansDeps } from './modules/plans/application/service.js';
import { createPlansRoutes } from './modules/plans/http/routes.js';
import { createMongoQuotaGrantStore, createMongoSubscriptionStore, ensurePlansIndexes } from './modules/plans/infrastructure/mongoSubscriptionStore.js';
import { createMongoChargeStore, ensureBillingIndexes } from './modules/plans/infrastructure/mongoChargeStore.js';
import { createWompiBilling } from './modules/plans/infrastructure/wompiBilling.js';
import { expireStaleCharges, sendRenewalNotices, type BillingDeps } from './modules/plans/application/billingService.js';
import { BILLING_WEBHOOK_RATE_LIMIT } from './modules/plans/domain/billing.js';
import { composeRenewalNotice } from './modules/plans/domain/notices.js';
import { createInviteTokens } from './modules/team/infrastructure/crypto.js';
import {
  createMongoInvitationStore,
  createMongoMemberStore,
  ensureTeamIndexes,
} from './modules/team/infrastructure/mongoTeamStore.js';

/** Filtros de las exportaciones: llegan como texto y solo se aceptan valores conocidos. */
const ORDER_STATUS_FILTER = z.enum(['pending_confirmation', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'returned']);
const PAYMENT_STATUS_FILTER = z.enum(['pending', 'authorized', 'paid', 'failed', 'expired', 'pay_on_delivery', 'refunded', 'partially_refunded']);
const PRODUCT_STATUS_FILTER = z.enum(['draft', 'active', 'archived']);
type ProductCursorOf = NonNullable<Parameters<CatalogDeps['products']['list']>[3]>;

/** Piezas sustituibles: las pruebas inyectan un reloj fijo y adaptadores que no salen a la red. */
export interface ComposeOverrides {
  mail?: MailPort;
  captcha?: CaptchaPort;
  clock?: Clock;
  /** Pruebas: almacenamiento en memoria en lugar del disco. */
  files?: FileStorage;
  /** Pruebas: cliente HTTP por proveedor (por ejemplo, con `fetch` apuntando a un servidor simulado). */
  http?: (provider: string) => HttpClient;
  silent?: boolean;
  /** Pruebas: apaga (o enciende) «hay quien responda por el bot» aunque el modelo esté configurado. Sin esto manda `LlmPort.available()`. */
  botResponder?: { available(): boolean };
  /** Pruebas: resolución de nombres de los webhooks propios (por omisión, el DNS del sistema). */
  hostResolver?: HostResolver;
  /** Pruebas: cliente HTTP de los envíos a webhooks propios (por omisión, el cliente común de red). */
  webhookHttp?: HttpClient;
  /** Pruebas: bus de avisos en tiempo real propio, para comprobar lo que se publica. */
  events?: EventBus;
  /** Pruebas: ejecuta el turno del bot cuando la prueba lo pide (por omisión arranca de inmediato, en segundo plano). */
  botScheduler?: (run: () => Promise<void>) => void;
  /** Pruebas: ejecuta las importaciones y exportaciones cuando la prueba lo pide (por omisión, de inmediato en segundo plano). */
  transferScheduler?: (run: () => Promise<void>) => void;
  /** Pruebas: extensiones registradas (por omisión, el registro revisado, hoy vacío). */
  extensions?: readonly ExtensionDefinition[];
  /** Pruebas: espera a que terminen los envíos en segundo plano. */
  background?: (task: Promise<void>) => void;
}

type HttpFor = (provider: string) => HttpClient;

const selectMail = (config: AppConfig, httpFor: HttpFor): MailPort =>
  config.MAIL_PROVIDER === 'resend' && config.RESEND_API_KEY
    ? createResendMailAdapter({
        apiKey: config.RESEND_API_KEY,
        from: config.MAIL_FROM,
        baseUrl: config.RESEND_BASE_URL,
        http: httpFor('Resend'),
      })
    : createLogMailAdapter();

const selectCaptcha = (config: AppConfig, httpFor: HttpFor): CaptchaPort =>
  config.CAPTCHA_PROVIDER === 'turnstile' && config.TURNSTILE_SECRET_KEY
    ? createTurnstileAdapter({
        secret: config.TURNSTILE_SECRET_KEY,
        verifyUrl: config.TURNSTILE_VERIFY_URL,
        http: httpFor('Turnstile'),
      })
    : createOffCaptchaAdapter();

/** Sin las tres credenciales (solo desarrollo y pruebas), Google responde 502 en lugar de simularse. */
const selectGoogle = (config: AppConfig, httpFor: HttpFor, clock: Clock): GoogleIdentityPort =>
  config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET && config.GOOGLE_REDIRECT_URI
    ? createGoogleIdentity({
        clientId: config.GOOGLE_CLIENT_ID,
        clientSecret: config.GOOGLE_CLIENT_SECRET,
        redirectUri: config.GOOGLE_REDIRECT_URI,
        authUrl: config.GOOGLE_AUTH_URL,
        tokenUrl: config.GOOGLE_TOKEN_URL,
        jwksUrl: config.GOOGLE_JWKS_URL,
        issuer: config.GOOGLE_ISSUER,
        jwksCacheSeconds: config.GOOGLE_JWKS_CACHE_SECONDS,
        http: httpFor('Google'),
        clock,
      })
    : createUnconfiguredGoogle();

/** Sin `GEMINI_API_KEY` el modelo no está disponible y no se simula: el bot no responde y las conversaciones pasan a una persona. */
const selectLlm = (config: AppConfig, httpFor: HttpFor): LlmPort =>
  config.GEMINI_API_KEY
    ? createGeminiAdapter({
        apiKey: config.GEMINI_API_KEY,
        baseUrl: config.GEMINI_BASE_URL,
        model: config.GEMINI_MODEL,
        timeoutMs: config.LLM_TIMEOUT_MS,
        retries: config.LLM_RETRIES,
        http: httpFor('Gemini'),
      })
    : createUnconfiguredLlm();

/** Almacenamiento de archivos según `FILE_STORAGE_PROVIDER`. Para otro proveedor: un adaptador de `FileStorage` aquí. */
/**
 * Archivos con datos de personas (RUT, adjuntos de clientes): bucket privado propio si hay `R2_PRIVATE_BUCKET`; si no, el mismo de las
 * imágenes. Nunca se leen por dirección pública: solo con una dirección temporal firmada.
 */
const selectPrivateStorage = (config: AppConfig, httpFor: HttpFor, shared: FileStorage): FileStorage =>
  config.FILE_STORAGE_PROVIDER === 'r2' && config.R2_PRIVATE_BUCKET && config.R2_ACCESS_KEY_ID && config.R2_SECRET_ACCESS_KEY && config.FILE_PUBLIC_BASE_URL
    ? createR2FileStorage({
        accessKeyId: config.R2_ACCESS_KEY_ID,
        secretAccessKey: config.R2_SECRET_ACCESS_KEY,
        bucket: config.R2_PRIVATE_BUCKET,
        accountId: config.R2_ACCOUNT_ID,
        endpoint: config.R2_ENDPOINT,
        publicBaseUrl: config.FILE_PUBLIC_BASE_URL,
        http: httpFor('R2'),
      })
    : shared;

const selectStorage = (config: AppConfig, httpFor: HttpFor): FileStorage =>
  config.FILE_STORAGE_PROVIDER === 'r2' && config.R2_ACCESS_KEY_ID && config.R2_SECRET_ACCESS_KEY && config.R2_BUCKET && config.FILE_PUBLIC_BASE_URL
    ? createR2FileStorage({
        accessKeyId: config.R2_ACCESS_KEY_ID,
        secretAccessKey: config.R2_SECRET_ACCESS_KEY,
        bucket: config.R2_BUCKET,
        accountId: config.R2_ACCOUNT_ID,
        endpoint: config.R2_ENDPOINT,
        publicBaseUrl: config.FILE_PUBLIC_BASE_URL,
        http: httpFor('R2'),
      })
    : createLocalFileStorage({
        dir: config.FILE_LOCAL_DIR,
        publicBaseUrl: config.FILE_PUBLIC_BASE_URL ?? `http://localhost:${config.PORT}/media`,
      });

/** Raíz de composición: único lugar que conoce las implementaciones concretas de cada puerto. */
export const composeApp = async (
  config: AppConfig,
  mongo: MongoConnection,
  overrides: ComposeOverrides = {},
): Promise<FastifyInstance> => {
  await ensureAuthIndexes(mongo.db);
  await ensureCodeIndexes(mongo.db);
  await ensureLoginAttemptIndexes(mongo.db);
  await ensureSignupIndexes(mongo.db);
  await ensureOAuthStateIndexes(mongo.db);
  await ensurePasskeyIndexes(mongo.db);
  await ensureMfaIndexes(mongo.db);
  await ensureTeamIndexes(mongo.db);
  await ensurePlansIndexes(mongo.db);
  await ensureBillingIndexes(mongo.db);
  await ensureCatalogProductIndexes(mongo.db);
  await ensureCatalogTaxonomyIndexes(mongo.db);
  await ensureStoreSettingsIndexes(mongo.db);
  await ensureAppearanceIndexes(mongo.db);
  await ensurePolicyVersionIndexes(mongo.db);
  await ensureConversationIndexes(mongo.db);
  await ensureBotIndexes(mongo.db);
  await ensureCallbackIndexes(mongo.db);
  await ensureAiUsageIndexes(mongo.db);
  await ensureIntegrationIndexes(mongo.db);
  await ensureChannelIndexes(mongo.db);
  await ensureContactIndexes(mongo.db);
  await ensureOrderIndexes(mongo.db);
  await ensureCartIndexes(mongo.db);
  await ensureCheckoutIndexes(mongo.db);
  await ensureRateLimitIndexes(mongo.db);
  await ensurePaymentIndexes(mongo.db);
  await ensureJobIndexes(mongo.db);
  await ensureControlPlaneIndexes(mongo.db);
  await ensureControlPlaneAdminIndexes(mongo.db);
  await ensureBookingIndexes(mongo.db);
  await ensureTransferIndexes(mongo.db);

  const accessTokens = await createAccessTokenService({
    privateKeyPem: config.JWT_PRIVATE_KEY,
    publicKeyPem: config.JWT_PUBLIC_KEY,
    issuer: config.JWT_ISSUER,
    ttlSeconds: config.ACCESS_TOKEN_TTL_SECONDS,
  });

  const clock = overrides.clock ?? { now: () => new Date() };
  const httpFor: HttpFor =
    overrides.http ??
    ((provider) =>
      createFetchHttpClient({ provider, defaultTimeoutMs: config.UPSTREAM_TIMEOUT_MS, defaultRetries: config.UPSTREAM_RETRIES }));
  const mail = overrides.mail ?? selectMail(config, httpFor);
  // Un envío fallido no lleva el cuerpo del correo; la persona ya recibió la respuesta de la petición.
  const background =
    overrides.background ??
    ((task: Promise<void>) => {
      task.catch(() => process.stderr.write('No se pudo enviar un correo.\n'));
    });

  const inviteTokens = createInviteTokens();
  const invitations = createMongoInvitationStore(mongo.db);
  const members = createMongoMemberStore(mongo.db);

  // Cifrado por campo (llaves de pasarelas y tokens de canales) y canales conectados: el uso del plan los mide.
  const cipher = createFieldCipherFromConfig(config);
  const channelStore = createMongoChannelStore(mongo.db);
  const subscriptions = createMongoSubscriptionStore(mongo.db);
  const aiUsage = createMongoAiUsageStore(mongo.db);
  const integrationStore = createMongoIntegrationStore(mongo.db);
  const bookingStore = createMongoBookingStore(mongo.db);
  // Precios, promociones y avisos: los fija el Control Plane; el módulo de planes los lee por un puerto (con caché corta).
  const defaultBook = defaultPriceBook();
  const pricingDefaults = {
    names: { plan_pro: PLAN_CATALOG.plan_pro.name, plan_business: PLAN_CATALOG.plan_business.name },
    config: { plans: defaultBook.plans, launchMonths: defaultBook.terms.launchMonths, annualDiscountPercent: defaultBook.terms.annualDiscountPercent },
  };
  const cpPricing = createMongoPricingStore(mongo.db);
  const cpPromotions = createMongoPromotionStore(mongo.db);
  const cpBanners = createMongoBannerStore(mongo.db);
  // Cupos y funciones de los planes: los del catálogo, salvo lo que el Control Plane haya cambiado (caché corta).
  const cpPlans = createMongoPlansStore(mongo.db);
  const entitlementDefaults = defaultEntitlements();
  const entitlementConfig = {
    plan_free: { limits: { ...entitlementDefaults.plan_free.limits }, features: { ...entitlementDefaults.plan_free.features } },
    plan_pro: { limits: { ...entitlementDefaults.plan_pro.limits }, features: { ...entitlementDefaults.plan_pro.features } },
    plan_business: { limits: { ...entitlementDefaults.plan_business.limits }, features: { ...entitlementDefaults.plan_business.features } },
  };
  const cpPriceSource = createPriceSource({ pricing: cpPricing, promotions: cpPromotions, plans: cpPlans, defaults: pricingDefaults.config, entitlementDefaults: entitlementConfig });
  const plansDeps: PlansDeps = {
    prices: {
      current: async (now): Promise<PriceBook> => {
        const shape = await cpPriceSource.current(now);
        const entitlements = defaultEntitlements();
        for (const id of PLAN_IDS) {
          for (const key of LIMIT_KEYS) entitlements[id].limits[key] = shape.entitlements[id].limits[key] ?? entitlements[id].limits[key];
          for (const key of FEATURE_KEYS) entitlements[id].features[key] = shape.entitlements[id].features[key] ?? entitlements[id].features[key];
        }
        return { plans: shape.plans, entitlements, terms: shape.terms, promotions: shape.promotions };
      },
    },
    store: subscriptions,
    clock,
    // Cada módulo que mide consumo se conecta aquí; lo que aún no se mide cuenta 0. Los puestos son los
    // integrantes no deshabilitados más las invitaciones vigentes (la misma cuenta que usa el equipo).
    usage: {
      current: async (tenantId, now) => ({
        seats: (await members.countActive(tenantId)) + (await invitations.countLivePending(tenantId, now)),
        channels: await channelStore.countQuota(tenantId),
        // Tokens de IA del mes (bot, simulador y sugerencias): el cupo se reinicia el día 1 a las 00:00 de Bogotá.
        ai_tokens: await aiUsage.used(tenantId, now),
        // Mensajes del mes de Bogotá (cliente, bot y personas): al agotarse el cupo el bot deja de responder y pasa a una persona.
        messages_month: await conversationStore.countMessagesSince(tenantId, monthStart(now)),
        // Integraciones del negocio (B17): las desconectadas no gastan cupo.
        connectors: await integrationStore.countActive(tenantId),
        // Agenda: reservas creadas en el mes de Bogotá y profesionales activos.
        bookings_month: await bookingStore.countCreatedSince(tenantId, monthStart(now)),
        'booking.professionals': (await bookingStore.listProfessionals(tenantId)).filter((item) => item.isActive).length,
      }),
    },
  };
  // Banderas del catálogo del Control Plane: interruptores de la plataforma que cada módulo lee por este puerto.
  const cpFlags = createMongoFlagStore(mongo.db);
  const cpSandbox = createMongoSandboxStore(mongo.db);
  const sandboxGate = createSandboxGate(mongo.db, cpSandbox);
  const flags = createFlagReader(cpFlags, sandboxGate.flagOverridesOf);
  const baseGuards = createEntitlementGuards(plansDeps);
  /** Función del plan → bandera que la apaga para todos o para un negocio (además del plan, nunca en lugar de él). */
  const FEATURE_FLAGS: Partial<Record<FeatureKey, FlagKey>> = { 'bot.simulator.ai': 'bot.simulator.ai', 'store.assistant': 'assistant.live', 'bookings.deposits': 'bookings.online_payment' };
  const guards: EntitlementGuards = {
    ...baseGuards,
    requireFeature: async (tenantId, feature) => {
      const flag = FEATURE_FLAGS[feature];
      if (flag !== undefined && !(await flags.enabled(flag, tenantId))) {
        throw new AppError(503, ERROR_CODES.unavailable, 'Esta función está desactivada por ahora. Inténtalo más adelante.');
      }
      await baseGuards.requireFeature(tenantId, feature);
    },
  };
  // Facturación por negocio desde el Control Plane: el módulo de planes es dueño de las suscripciones y de los cupos.
  const billingAdminDeps: BillingAdminDeps = { ...plansDeps, grants: createMongoQuotaGrantStore(mongo.db) };

  const codes = createMongoCodeStore(mongo.db);
  // Tope diario de correos compartido: los códigos de acceso y las invitaciones salen por el mismo Resend.
  const invitationMailsSince = (since: Date): Promise<number> => invitations.countSentSince(null, since);

  const teamRoutes = createTeamRoutes({
    members,
    invitations,
    mail,
    mailBudget: {
      limit: config.OTP_DAILY_BUDGET,
      sentSince: async (since) => (await codes.sentSince(since)) + (await invitationMailsSince(since)),
    },
    seats: { limitFor: (tenantId) => guards.limitOf(tenantId, 'seats') },
    tokens: inviteTokens,
    clock,
    policy: {
      invitationTtlDays: config.TEAM_INVITATION_TTL_DAYS,
      dailyInvitationLimit: config.TEAM_INVITATIONS_DAILY_LIMIT,
      resendCooldownSeconds: config.TEAM_INVITATION_RESEND_COOLDOWN_SECONDS,
    },
    acceptBaseUrl: config.APP_BASE_URL.replace(/\/+$/, ''),
    background,
  });

  // Un solo limitador de frecuencia (cuenta con el HMAC de la IP, nunca la IP): acceso, carrito y webhook de pagos.
  const limiter = createMongoRateLimiter({ db: mongo.db, clock, secret: config.CODE_HASH_SECRET });

  // Cobro de suscripciones con la cuenta de Wompi de la plataforma (sin llaves: contratar, renovar y subir responden 503). Cada
  // periodo se paga por la pasarela alojada; el webhook (/webhooks/suscripciones) es quien activa el acceso.
  const billingDeps: BillingDeps = {
    ...plansDeps,
    charges: createMongoChargeStore(mongo.db),
    gateway: createWompiBilling({
      publicKey: config.WOMPI_PLATFORM_PUBLIC_KEY,
      integritySecret: config.WOMPI_PLATFORM_INTEGRITY_SECRET,
      eventsSecret: config.WOMPI_PLATFORM_EVENTS_SECRET,
      sandboxApiUrl: config.WOMPI_SANDBOX_API_URL,
      liveApiUrl: config.WOMPI_LIVE_API_URL,
      checkoutBaseUrl: config.WOMPI_CHECKOUT_URL,
      http: httpFor('Wompi'),
    }),
    returnUrl: `${config.APP_BASE_URL.replace(/\/+$/, '')}/subscription`,
    confirmTransactions: config.WOMPI_CONFIRM_TRANSACTIONS,
    webhookLimiter: { hit: (ip) => enforceRateLimit(limiter, BILLING_WEBHOOK_RATE_LIMIT, ip) },
    notifier: {
      notify: async (tenantId, notice) => {
        const [people, businessName] = await Promise.all([members.list(tenantId), members.tenantName(tenantId)]);
        const { subject, text } = composeRenewalNotice({ businessName: businessName ?? 'tu negocio', ...notice });
        // Quienes pagan el plan: dueños y administradores activos.
        for (const person of people.filter((member) => member.status === 'active' && (member.role === 'owner' || member.role === 'admin'))) {
          await mail.sendPlatformNotice({ to: person.email, subject, text });
        }
      },
    },
  };
  const plansRoutes = createPlansRoutes(billingDeps);

  const authStore = createMongoAuthStore(mongo.db);

  const authRoutes = createAuthRoutes(
    {
      store: authStore,
      accessTokens,
      refreshTokens: createRefreshTokenFactory(),
      hasher: await createPasswordHasher(),
      clock,
      policy: { refreshTtlDays: config.REFRESH_TOKEN_TTL_DAYS },
      codes,
      loginAttempts: createMongoLoginAttemptStore(mongo.db),
      limiter,
      otherMailsSince: invitationMailsSince,
      signups: createMongoSignupStore(mongo.db),
      invitations: createInvitationGateway({ invitations, tokens: inviteTokens }),
      subscriptions: createSubscriptionGateway({ store: subscriptions }),
      termsVersion: config.TERMS_VERSION,
      codeCrypto: createCodeCrypto(config.CODE_HASH_SECRET),
      mail,
      captcha: overrides.captcha ?? selectCaptcha(config, httpFor),
      resetBaseUrl: config.APP_BASE_URL.replace(/\/+$/, ''),
      dailyBudget: config.OTP_DAILY_BUDGET,
      background,
      google: selectGoogle(config, httpFor, clock),
      oauthStates: createMongoOAuthStateStore(mongo.db),
      identityCrypto: createIdentityCrypto(),
      passkeys: createMongoPasskeyStore(mongo.db),
      mfa: createMongoMfaStore(mongo.db),
      mfaChallenges: createMongoLoginChallengeStore(mongo.db),
      mfaCrypto: createMfaCrypto(config.CODE_HASH_SECRET),
      cipher,
      mfaAvailable: config.ENCRYPTION_MASTER_KEY !== undefined,
      challenges: createMongoChallengeStore(mongo.db),
      webauthn: createSimpleWebAuthn({
        rpId: config.WEBAUTHN_RP_ID ?? 'localhost',
        rpName: config.WEBAUTHN_RP_NAME,
        origins: config.WEBAUTHN_ORIGINS.length > 0 ? config.WEBAUTHN_ORIGINS : [new URL(config.APP_BASE_URL).origin],
        userVerification: config.WEBAUTHN_USER_VERIFICATION,
        timeoutMs: PASSKEY_POLICY.timeoutMs,
      }),
    },
    { cookieSecure: config.COOKIE_SECURE, appBaseUrl: config.APP_BASE_URL.replace(/\/+$/, '') },
  );

  // La guarda relee la pertenencia: un cambio de rol o una baja rigen ya, no al vencer el token de acceso.
  const kit = createRouteKit(loadContract(), accessTokens, createMongoMembershipCheck(mongo.db), sandboxGate);

  // Archivos: el módulo de catálogo solo conoce `ImageService`; el proveedor (disco hoy, S3 o R2 después) se
  // elige aquí. Para pasar a S3 se agrega un adaptador de `FileStorage` y se selecciona por configuración.
  const storage = overrides.files ?? selectStorage(config, httpFor);
  const privateStorage = overrides.files ?? selectPrivateStorage(config, httpFor, storage);
  const catalogDeps: CatalogDeps = {
    products: createMongoProductStore(mongo.db),
    taxonomy: createMongoTaxonomyStore(mongo.db),
    images: createImageUploader(storage),
    sanitizer: createHtmlSanitizer(),
    gate: guards,
    clock,
  };
  const catalogRoutes = createCatalogRoutes(catalogDeps);

  // Tienda: configuración del panel y lecturas públicas. El catálogo le entrega su lectura pública por un puerto;
  // el nombre del negocio sale del módulo de acceso.
  const storePort = new URL(config.APP_BASE_URL).port;
  const storeDomains = [...(config.STORE_PUBLIC_DOMAIN ? [config.STORE_PUBLIC_DOMAIN] : []), config.STORE_LOCAL_DOMAIN];
  const storefront = createMongoStorefrontReader(mongo.db);
  // Pasarelas de cobro: el módulo de tienda solo lee su estado (sin llaves) por este puerto.
  const providerStore = createMongoProviderStore(mongo.db);
  const storeImages = createImageUploader(storage);
  const storeDeps: StoreDeps = {
    settings: createMongoStoreSettingsStore(mongo.db),
    catalog: storefront,
    appearance: createMongoAppearanceStore(mongo.db),
    policyVersions: createMongoPolicyVersionStore(mongo.db),
    extensions: overrides.extensions ?? EXTENSION_REGISTRY,
    // `bookingDeps` se declara más abajo: los cierres solo corren al atender una petición, ya con todo armado.
    bookings: {
      bookableIds: (tenantId) => bookableIds(bookingDeps, tenantId),
      infoFor: (tenantId, productId) => bookingInfo(bookingDeps, tenantId, productId),
    },
    files: {
      uploadImage: (tenantId, folder, bytes) => storeImages.upload(tenantId, folder, bytes),
      isOwnImageUrl: (url) => storeImages.isOwnUrl(url),
      // Archivos privados (RUT): clave nueva por archivo bajo el negocio; se leen solo con una dirección temporal.
      putPrivate: async (tenantId, folder, extension, contentType, bytes) => {
        const key = `${tenantId}/${folder}/${newId('rut')}.${extension}`;
        await privateStorage.put(key, bytes, contentType);
        return key;
      },
      readUrl: (key, expiresSeconds) => privateStorage.presign(key, { method: 'GET', expiresSeconds }),
    },
    people: { nameOf: async (userId) => (await authStore.findUserById(userId))?.fullName ?? null },
    payments: { list: (tenantId) => listProviderViews(providerStore, tenantId) },
    tenants: {
      nameOf: async (tenantId) => (await authStore.findTenants([tenantId]))[0]?.name ?? null,
      isSuspended: async (tenantId) => (await authStore.findTenants([tenantId]))[0]?.suspended === true,
    },
    gate: guards,
    clock,
    publicUrlOf: (slug) =>
      config.STORE_PUBLIC_DOMAIN
        ? `https://${slug}.${config.STORE_PUBLIC_DOMAIN}`
        : `http://${slug}.${config.STORE_LOCAL_DOMAIN}${storePort ? `:${storePort}` : ""}`,
    apiPublicUrl: config.API_PUBLIC_URL ?? `http://localhost:${config.PORT}`,
    storeDomains,
    templates: {
      allowed: async (tenantId, templateId) => {
        const flag: FlagKey | null = templateId === 'showcase' ? 'store.templates.showcase' : templateId === 'services' ? 'store.templates.services' : null;
        return flag === null || (await flags.enabled(flag, tenantId));
      },
    },
  };
  const storeRoutes = createStoreRoutes(storeDeps);

  // Pruebas: pasan su propio bus para leer los avisos al panel (message.created, handoff.requested…).
  const eventBus = overrides.events ?? createEventBus();

  // Integraciones del negocio (B17): credenciales cifradas por campo, proveedores de envío y facturación por el cliente HTTP único, y
  // webhooks propios firmados con protección contra SSRF. Implementadas, sin validar contra el proveedor.
  const hostResolver = overrides.hostResolver ?? createDnsResolver();
  const webhookDeps: WebhookDeps = {
    store: integrationStore,
    cipher,
    resolver: hostResolver,
    transport: createWebhookTransport(overrides.webhookHttp),
    clock,
  };

  // Contactos y pedidos. Se hablan por puertos que se conectan aquí: pedidos usa contactos (buscar o crear por teléfono y
  // guardar totales) y el catálogo (inventario); contactos usa pedidos solo para anonimizar su copia al suprimir.
  const contactStore = createMongoContactStore(mongo.db);
  const orderStore = createMongoOrderStore(mongo.db);
  const contactDeps: ContactDeps = {
    contacts: contactStore,
    orders: orderStore,
    bookings: bookingStore,
    // `conversationDeps` se declara más abajo: el cierre solo se ejecuta al suprimir un contacto, ya con todo armado.
    conversations: { anonymizeContact: (tenantId, contactId) => anonymizeContactConversations(conversationDeps, tenantId, contactId) },
    gate: guards,
    clock,
  };
  const orderDeps: OrderDeps = {
    orders: orderStore,
    // `paymentDeps` se declara más abajo: el cierre solo se ejecuta al cancelar un pedido, ya con todo armado.
    payments: {
      onCancelled: (tenantId, orderId) => closeOrderAttempts(paymentDeps, tenantId, orderId),
      alertFor: (tenantId, orderId) => unresolvedPaymentAlert(paymentDeps, tenantId, orderId),
    },
    stock: createMongoStockLedger(mongo.db),
    contacts: {
      findOrCreate: (tenantId, input) => findOrCreateContact(contactDeps, tenantId, { ...input, channel: 'webchat' }),
      setTotals: (tenantId, contactId, totals) => contactStore.setTotals(tenantId, contactId, totals),
    },
    // Avisos del pedido: evento en tiempo real y, si salió de una conversación, un mensaje del sistema en ella.
    notices: {
      notify: async (notice) => {
        eventBus.publish({ type: notice.type, tenantId: notice.tenantId, data: notice.data });
        // Webhooks propios del negocio: en segundo plano y firmados; un fallo marca la conexión y nunca revierte el pedido.
        background(dispatchWebhookEvent(webhookDeps, { type: notice.type, tenantId: notice.tenantId, data: notice.data }).then(() => undefined));
        if (notice.conversationId !== null) await postSystemNotice(conversationDeps, notice.tenantId, notice.conversationId, { type: 'order_event', text: notice.text });
      },
    },
    // Cada compra se ata a la conversación abierta del contacto (`conversationDeps` se declara más abajo; el cierre corre ya armado).
    origin: { originOf: (tenantId, contactId) => originConversationOf(conversationDeps, tenantId, contactId) },
    access: createOrderAccess(config.CODE_HASH_SECRET),
    shops: { resolve: async (host) => ({ tenantId: (await resolvePublishedStore(storeDeps, host)).tenantId }) },
    gate: guards,
    clock,
  };

  // Pagos en línea (Wompi por negocio). Pedidos y tienda se hablan por puertos: pagos no importa sus internos. Implementada,
  // sin validar contra el proveedor.
  const paymentDeps: PaymentDeps = {
    providers: providerStore,
    attempts: createMongoAttemptStore(mongo.db),
    incidents: createMongoIncidentStore(mongo.db),
    refunds: createMongoRefundStore(mongo.db),
    refundLimiter: { hit: (tenantId) => enforceRateLimit(limiter, REFUND_RATE_LIMIT, tenantId) },
    webhookLimiter: { hit: (ip) => enforceRateLimit(limiter, WEBHOOK_RATE_LIMIT, ip) },
    wompi: createWompiGateway({ sandboxApiUrl: config.WOMPI_SANDBOX_API_URL, liveApiUrl: config.WOMPI_LIVE_API_URL, http: httpFor('Wompi') }),
    orders: {
      find: (tenantId, orderId) => getOrder(orderDeps, tenantId, orderId),
      referenceOf: (tenantId, orderId) => getPaymentReference(orderDeps, tenantId, orderId),
      applyRefund: (tenantId, orderId, amountCop) => applyOrderRefund(orderDeps, tenantId, orderId, amountCop),
      apply: (tenantId, orderId, outcome) => applyPaymentOutcome(orderDeps, tenantId, orderId, outcome),
    },
    store: {
      settings: (tenantId) => getPaymentSettings(storeDeps, tenantId),
      revertIfNoPaymentMethod: (tenantId) => revertIfNoPaymentMethod(storeDeps, tenantId),
      // La persona vuelve a la página de su pedido en la tienda (ruta `/order/:id` del front).
      returnUrl: async (tenantId, orderId) => {
        const record = await storeDeps.settings.findByTenant(tenantId);
        if (!record) throw notFound();
        return `${storeDeps.publicUrlOf(record.slug)}/order/${orderId}`;
      },
    },
    cipher,
    gate: guards,
    clock,
    checkoutBaseUrl: config.WOMPI_CHECKOUT_URL,
    confirmTransactions: config.WOMPI_CONFIRM_TRANSACTIONS,
  };

  // Carritos y borradores de checkout (tienda pública). Resuelven la tienda por el host con el caso de uso del módulo
  // `store` y leen el catálogo por el mismo puerto de lectura pública; ninguno importa los internos del otro.
  const cartDeps: CartDeps = {
    shops: {
      resolve: async (host) => {
        const store = await resolvePublishedStore(storeDeps, host);
        return {
          tenantId: store.tenantId,
          policiesVersion: store.policiesVersion,
          purchaseRules: store.purchaseRules,
          hostedPayment: await hasConnectedGateway(providerStore, store.tenantId),
          deliveryOptions: store.deliveryOptions,
          manualPayments: store.manualPayments,
        };
      },
    },
    catalog: storefront,
    carts: createMongoCartStore(mongo.db),
    checkouts: createMongoCheckoutStore(mongo.db),
    // Solo el HMAC de la IP llega a la base; el secreto es el mismo que protege los códigos de acceso.
    limiter,
    orders: {
      place: (order) => placeOrder(orderDeps, order),
      findByCheckout: (tenantId, checkoutId) => findOrderByCheckout(orderDeps, tenantId, checkoutId),
    },
    payments: { urlFor: (tenantId, order) => hostedPaymentUrl(paymentDeps, tenantId, order) },
    receipts: {
      orderPlaced: ({ host, tenantId, email, order, deliveryName, deliveryEta, paymentInstructions }) => {
        const send = async (): Promise<void> => {
          if (email === '') return;
          if (!(await limiter.hit(RECEIPT_RATE_LIMITS.recipient, email.toLowerCase())).allowed) return;
          if (!(await limiter.hit(RECEIPT_RATE_LIMITS.tenant, tenantId)).allowed) return;
          const store = await getStoreConfig(storeDeps, host);
          await mail.sendOrderReceipt({
            to: email,
            ...composeOrderReceipt({ order, seller: { businessName: store.businessName, ...store.legalData }, deliveryName, deliveryEta, paymentInstructions }),
          });
        };
        background(send());
      },
    },
    clock,
  };
  // Guía y factura: el módulo de integraciones pide el pedido y guarda el resultado por este puerto; no importa los internos de pedidos.
  const integrationDeps: FulfilmentDeps = {
    store: integrationStore,
    cipher,
    gateways: createProviderGateways({
      alegraUrl: config.ALEGRA_API_URL,
      siigoUrl: config.SIIGO_API_URL,
      siigoPartnerId: config.SIIGO_PARTNER_ID,
      stampInvoices: config.INVOICE_STAMPING_ENABLED,
      carrierUrls: { servientrega: config.SERVIENTREGA_API_URL, coordinadora: config.COORDINADORA_API_URL, interrapidisimo: config.INTERRAPIDISIMO_API_URL },
      http: httpFor('Proveedor'),
    }),
    resolver: hostResolver,
    plan: guards,
    clock,
    claims: createMongoFulfilmentClaims(mongo.db),
    orders: {
      find: async (tenantId, orderId) => {
        const order = await findOrderRecord(orderDeps, tenantId, orderId);
        return order
          ? {
              id: order.id,
              orderNumber: order.orderNumber,
              orderStatus: order.orderStatus,
              paymentStatus: order.paymentStatus,
              contactName: order.contactName,
              contactPhone: order.contactPhone,
              shippingAddress: order.shippingAddress,
              items: order.items,
              subtotalCop: order.subtotalCop,
              taxAmountCop: order.taxAmountCop,
              shippingCostCop: order.shippingCostCop,
              totalCop: order.totalCop,
              shipmentExists: order.shipment !== null,
              invoiceStatus: order.invoice?.status ?? null,
            }
          : null;
      },
      saveShipment: (tenantId, orderId, shipment) => attachShipment(orderDeps, tenantId, orderId, shipment),
      saveInvoice: (tenantId, orderId, invoice) => attachInvoice(orderDeps, tenantId, orderId, invoice),
    },
  };
  const integrationRoutes = createIntegrationRoutes(integrationDeps);
  const cartRoutes = createCartRoutes(cartDeps);
  const contactRoutes = createContactRoutes(contactDeps);
  const orderRoutes = createOrderRoutes(orderDeps, { cookieSecure: config.COOKIE_SECURE });
  const paymentRoutes = createPaymentRoutes(paymentDeps);

  // Conversaciones y avisos en tiempo real.
  const meta = createMetaGraph({
    appId: config.META_APP_ID,
    appSecret: config.META_APP_SECRET,
    oauthUrl: config.META_OAUTH_URL,
    graphUrl: config.META_GRAPH_URL,
    redirectUri: config.META_REDIRECT_URI ?? `${(config.API_PUBLIC_URL ?? `http://localhost:${config.PORT}`).replace(/\/+$/, '')}/api/v1/channels/connect/callback`,
    http: httpFor('Meta'),
  });
  const conversationStore = createMongoConversationStore(mongo.db);
  // Bot: configuración, estado, métricas y respuesta (B16). Responde solo con el modelo configurado (`LlmPort`); sin él, o con el bot en
  // pausa, toda conversación pasa a una persona. El modelo, el catálogo y el cupo `ai_tokens` se conectan aquí por puertos.
  const llm = selectLlm(config, httpFor);
  const botDeps: BotDeps = {
    store: createMongoBotStore(mongo.db),
    people: { nameOf: async (userId) => (await authStore.findUserById(userId))?.fullName ?? null },
    activity: { between: (tenantId, from, to) => conversationStore.botActivity(tenantId, from, to) },
    responder: { available: () => llm.available() && (overrides.botResponder?.available() ?? true) },
    gate: guards,
    clock,
    llm,
    catalog: createCatalogLookup(storefront),
    meter: {
      ensureBudget: async (tenantId) => {
        const now = clock.now();
        await guards.requireWithinLimit(tenantId, 'messages_month', await conversationStore.countMessagesSince(tenantId, monthStart(now)));
        await guards.requireWithinLimit(tenantId, 'ai_tokens', await aiUsage.used(tenantId, now));
      },
      charge: (tenantId, tokens) => aiUsage.add(tenantId, tokens, clock.now()),
    },
    business: { nameOf: async (tenantId) => (await authStore.findTenants([tenantId]))[0]?.name ?? null },
    // El bot nunca toca los datos de las conversaciones: pide a ese módulo leer, responder y traspasar.
    conversations: {
      claim: (tenantId, id) => claimBotTurn(conversationDeps, tenantId, id),
      release: (tenantId, id) => releaseBotTurn(conversationDeps, tenantId, id),
      load: (tenantId, id) => loadBotContext(conversationDeps, tenantId, id),
      markSeen: (tenantId, id, seq) => markBotSeen(conversationDeps, tenantId, id, seq),
      reply: (tenantId, id, reply) => replyAsBot(conversationDeps, tenantId, id, reply),
      handoff: (tenantId, id, handoff) => handoffByBot(conversationDeps, tenantId, id, handoff),
    },
    // Un solo limitador por IP/persona para el simulador: 429 con `Retry-After` si hay demasiadas pruebas seguidas.
    turnLimiter: { hit: (tenantId, conversationId) => enforceRateLimit(limiter, BOT_CONTACT_TURN_RATE_LIMIT, `${tenantId}:${conversationId}`) },
    simulationLimiter: { hit: (tenantId, userId) => enforceRateLimit(limiter, BOT_SIMULATION_RATE_LIMIT, `${tenantId}:${userId}`) },
    maxOutputTokens: config.LLM_MAX_OUTPUT_TOKENS,
  };
  // El turno del bot corre en segundo plano: el mensaje del cliente ya está guardado y un fallo deja la conversación a una persona.
  const scheduleBot =
    overrides.botScheduler ??
    ((run: () => Promise<void>) => {
      run().catch(() => process.stderr.write('No se pudo procesar la respuesta del bot.\n'));
    });
  const botRoutes = createBotRoutes(botDeps);
  const conversationDeps: ConversationDeps = {
    store: conversationStore,
    team: {
      canHandle: async (tenantId, userId) => {
        const member = await members.find(tenantId, userId);
        return member !== null && member.status === 'active' && member.role !== 'viewer';
      },
    },
    contacts: {
      findOrCreate: (tenantId, input) =>
        findOrCreateContact(contactDeps, tenantId, {
          fullName: input.fullName,
          phone: input.phone,
          email: null,
          channel: input.channel === 'store_assistant' ? 'webchat' : input.channel,
          ...(input.resolveName ? { resolveName: input.resolveName } : {}),
        }),
    },
    bot: {
      isActive: async (tenantId) => (await botMode(botDeps, tenantId)) === 'active',
      mode: (tenantId) => botMode(botDeps, tenantId),
    },
    botDispatch: { inbound: (tenantId, conversationId) => scheduleBot(() => runBotForConversation(botDeps, tenantId, conversationId)) },
    callbacks: createMongoCallbackStore(mongo.db),
    // El horario del equipo es el publicado en la configuración del bot.
    teamHours: { open: (tenantId, channel, at) => isTeamAvailable(botDeps, tenantId, channel, at) },
    // Adjuntos entrantes: carpeta privada `{tenantId}/media/`, una clave nueva por archivo; se ven con una dirección temporal.
    media: {
      put: async (tenantId, extension, contentType, bytes) => {
        const key = `${tenantId}/${MEDIA_FOLDER}/${newId('att')}.${extension}`;
        await privateStorage.put(key, bytes, contentType);
        return key;
      },
      remove: (key) => privateStorage.remove(key),
      readUrl: (key, expiresSeconds) => privateStorage.presign(key, { method: 'GET', expiresSeconds }),
    },
    // Webchat y asistente de la tienda no salen a un proveedor; WhatsApp, Instagram y Messenger salen por Meta.
    sender: {
      send: async (conversation, message) =>
        conversation.channel === 'webchat' || conversation.channel === 'store_assistant'
          ? { status: 'sent', providerMessageId: null }
          : sendThroughChannel(
              { channels: channelStore, transport: meta, cipher, clock },
              { tenantId: conversation.tenantId, channelType: conversation.channel, channelId: conversation.channelId, recipient: conversation.contactPhone, text: message.content },
            ),
    },
    events: eventBus,
    gate: guards,
    clock,
  };
  const conversationRoutes = createConversationRoutes(conversationDeps);

  // Canales: conexión con Meta (OAuth), webhook de entrada y estados de entrega. Implementada, sin validar contra el proveedor.
  const channelDeps: ChannelDeps = {
    channels: channelStore,
    sessions: createMongoConnectSessionStore(mongo.db),
    provider: meta,
    cipher,
    gate: guards,
    clock,
  };
  // Archivos y nombre de perfil de los mensajes entrantes: usan el token del canal y el mismo cliente HTTP de Meta.
  const extras: InboundExtrasDeps = { channels: channelStore, transport: meta, cipher };
  const metaWebhookDeps: MetaWebhookDeps = {
    channels: channelStore,
    inbound: {
      receive: async (tenantId, message) => {
        await receiveInbound(conversationDeps, tenantId, {
          channel: message.channelType,
          channelId: message.channelId,
          phone: message.contactKey,
          name: message.contactName,
          providerMessageId: message.providerMessageId,
          text: message.text,
          type: message.type,
          receivedAt: message.receivedAt,
          ...(message.attachment ? { attachment: message.attachment } : {}),
          ...(message.resolveName ? { resolveName: message.resolveName } : {}),
        });
      },
    },
    delivery: {
      update: async (tenantId, providerMessageId, status, failureCode) => {
        await applyDeliveryStatus(conversationDeps, tenantId, providerMessageId, status, failureCode);
      },
      markRead: async (tenantId, receipt) => {
        await applyReadReceipt(conversationDeps, tenantId, {
          channel: receipt.channelType,
          channelId: receipt.channelId,
          contactPhone: receipt.contactKey,
          watermark: receipt.watermark,
          mid: receipt.mid,
        });
      },
    },
    extras,
    appSecret: config.META_APP_SECRET,
    verifyToken: config.META_VERIFY_TOKEN,
    clock,
  };
  const channelRoutes = createChannelRoutes(channelDeps, metaWebhookDeps, { panelBaseUrl: config.APP_BASE_URL.replace(/\/+$/, ''), cookieSecure: config.COOKIE_SECURE });
  const panelEventsRoutes = createPanelEventsRoutes(eventBus, undefined, config.PANEL_EVENTS_MAX_STREAM_SECONDS * 1000);

  // Métricas del panel y activación inicial: leen a los demás módulos solo por estos puertos.
  const metricsRoutes = createMetricsRoutes({ source: createMongoMetricsSource(mongo.db), clock });
  const products = createMongoProductStore(mongo.db);
  const onboardingRoutes = createOnboardingRoutes({
    store: createMongoOnboardingStore(mongo.db),
    status: createMongoOnboardingStatus(mongo.db),
    facts: {
      read: async (tenantId) => {
        const [channels, productCount, activeMembers, pendingInvites, conversations] = await Promise.all([
          channelStore.list(tenantId, { limit: 50 }),
          products.count(tenantId, {}),
          members.countActive(tenantId),
          invitations.countLivePending(tenantId, clock.now()),
          conversationStore.list(tenantId, { sort: 'newest', limit: 1 }),
        ]);
        return {
          connect_channel: channels.items.some((channel) => channel.status === 'connected'),
          sync_catalog: productCount > 0,
          invite_team: activeMembers > 1 || pendingInvites > 0,
          first_conversation: conversations.items.length > 0,
        };
      },
    },
    clock,
  });

  // Reservas: agenda del panel y de la tienda. Lee el catálogo, los contactos y las conversaciones solo por puertos.
  const toService = (product: Awaited<ReturnType<typeof storefront.findById>>): ServiceProduct | null =>
    product
      ? {
          id: product.id,
          slug: product.slug,
          title: product.title,
          priceCop: Math.min(...product.variants.map((variant) => variant.priceCop)),
          tax: product.tax,
          createdAt: product.createdAt,
        }
      : null;
  const toServices = (products: ReadonlyArray<Awaited<ReturnType<typeof storefront.findById>>>): ServiceProduct[] =>
    products.flatMap((product) => toService(product) ?? []);
  const bookingDeps: BookingDeps = {
    store: bookingStore,
    catalog: {
      findById: async (tenantId, id) => toService(await storefront.findById(tenantId, id)),
      findBySlug: async (tenantId, slug) => toService(await storefront.findBySlug(tenantId, slug)),
      findByIds: async (tenantId, ids) => toServices(await storefront.findByIds(tenantId, ids)),
      list: async (tenantId, { text, limit, cursor }) => {
        const page = await storefront.listProducts(tenantId, { sort: 'newest', limit, ...(text ? { text } : {}), ...(cursor ? { cursor } : {}) });
        return { items: toServices(page.items), next: page.next };
      },
    },
    contacts: {
      find: async (tenantId, id) => {
        const contact = await contactStore.findById(tenantId, id);
        return contact ? { id: contact.id, fullName: contact.fullName, phone: contact.phone, email: contact.email } : null;
      },
      findOrCreate: (tenantId, input) => findOrCreateContact(contactDeps, tenantId, { ...input, channel: 'webchat' }),
    },
    gate: guards,
    notices: {
      event: (tenantId, event) => eventBus.publish({ ...event, tenantId }),
      conversation: async (tenantId, conversationId, notice) => {
        await postSystemNotice(conversationDeps, tenantId, conversationId, notice);
      },
      mail: (tenantId, { to, subject, text }) => {
        const send = async (): Promise<void> => {
          if (!(await limiter.hit(BOOKING_RATE_LIMITS.mailRecipient, to.toLowerCase())).allowed) return;
          if (!(await limiter.hit(BOOKING_RATE_LIMITS.mailTenant, tenantId)).allowed) return;
          const record = await storeDeps.settings.findByTenant(tenantId);
          if (!record) return;
          const seller = { businessName: (await storeDeps.tenants.nameOf(tenantId)) ?? '', ...record.legalData };
          await mail.sendStoreNotice({ to, subject, text: text({ seller, storeUrl: storeDeps.publicUrlOf(record.slug) }) });
        };
        background(send());
      },
    },
    access: createBookingAccess(config.CODE_HASH_SECRET),
    limiter,
    shops: { resolve: async (host) => ({ tenantId: (await resolvePublishedStore(storeDeps, host)).tenantId }) },
    conversations: {
      isStoreAssistant: async (tenantId, conversationId) =>
        (await conversationStore.find(tenantId, conversationId))?.channel === 'store_assistant',
    },
    clock,
  };
  const bookingPanelRoutes = createBookingPanelRoutes(bookingDeps);
  const bookingStoreRoutes = createBookingStoreRoutes(bookingDeps, { cookieSecure: config.COOKIE_SECURE });

  // Importaciones y exportaciones en CSV: el motor es común y cada entidad se conecta aquí a su módulo.
  /** Recorre un listado paginado sin cargarlo entero. */
  const pages = async function* <T, C>(read: (cursor: C | undefined) => Promise<{ items: T[]; next: C | null }>): AsyncIterable<T> {
    let cursor: C | undefined;
    do {
      const page = await read(cursor);
      yield* page.items;
      cursor = page.next ?? undefined;
    } while (cursor !== undefined);
  };
  const asProductInput = (product: Parameters<Parameters<typeof createCatalogEntity>[0]['create']>[2]) => ({ ...product, tax: null });
  const transferDeps: TransferDeps = {
    store: createMongoTransferStore(mongo.db),
    entities: {
      contacts: createContactsEntity({
        existingPhones: async (tenantId, phones) => new Set(await contactStore.existingPhones(tenantId, phones)),
        create: (tenantId, contact) => importContact(contactDeps, tenantId, contact),
        all: (tenantId, { text }) =>
          pages((cursor: string | undefined) =>
            contactStore.list(tenantId, { limit: 500, ...(text ? { text } : {}), ...(cursor ? { cursor } : {}) }),
          ),
      }),
      orders: createOrdersEntity(
        {
          knownContactPhones: async (tenantId, phones) => new Set(await contactStore.existingPhones(tenantId, phones)),
          existingNumbers: async (tenantId, numbers) => new Set(await orderStore.existingNumbers(tenantId, numbers)),
          create: async (tenantId, { contactPhone, ...order }) => {
            const contact = await contactStore.findByPhone(tenantId, contactPhone);
            if (!contact) return false;
            return importOrder(orderDeps, tenantId, { ...order, contact: { id: contact.id, fullName: contact.fullName, phone: contact.phone } });
          },
          refreshTotals: async (tenantId, phones) => {
            for (const phone of phones) {
              const contact = await contactStore.findByPhone(tenantId, phone);
              if (contact) await refreshContactTotals(orderDeps, tenantId, contact.id);
            }
          },
          all: async function* (tenantId, filters) {
            const filter = {
              ...(filters.status ? { status: ORDER_STATUS_FILTER.parse(filters.status) } : {}),
              ...(filters.paymentStatus ? { paymentStatus: PAYMENT_STATUS_FILTER.parse(filters.paymentStatus) } : {}),
              ...(filters.contactId ? { contactId: filters.contactId } : {}),
              ...(filters.text ? { text: filters.text } : {}),
            };
            yield* pages((cursor: string | undefined) => orderStore.list(tenantId, filter, { limit: 500, ...(cursor ? { cursor } : {}) }));
          },
        },
        clock,
      ),
      catalog_products: createCatalogEntity({
        existing: async (tenantId, query) => {
          const found = await catalogDeps.products.findExisting(tenantId, query);
          return { slugs: new Set(found.map((item) => item.slug)), ids: new Set(found.map((item) => item.id)) };
        },
        problems: async (tenantId, product) => (await productProblems(catalogDeps, tenantId, asProductInput(product))).map((problem) => problem.error),
        create: async (tenantId, userId, product) => {
          if ((await catalogDeps.products.findExisting(tenantId, { slugs: [product.slug], ids: [] })).length > 0) return false;
          await createProduct(catalogDeps, { tenantId, userId }, asProductInput(product));
          return true;
        },
        all: (tenantId, { text, status, categoryId, collectionId }) =>
          pages(async (cursor: ProductCursorOf | undefined) => {
            const page = await catalogDeps.products.list(
              tenantId,
              {
                ...(text ? { q: text.toLowerCase() } : {}),
                ...(status ? { status: PRODUCT_STATUS_FILTER.parse(status) } : {}),
                ...(categoryId ? { categoryId } : {}),
                ...(collectionId ? { collectionId } : {}),
              },
              200,
              cursor ?? null,
            );
            return { items: page.items satisfies ProductRecord[], next: page.next };
          }),
      }),
    },
    gate: guards,
    links: createDownloadLinks(config.CODE_HASH_SECRET, config.API_PUBLIC_URL ?? `http://localhost:${config.PORT}`),
    schedule:
      overrides.transferScheduler ??
      ((run) => {
        run().catch(() => process.stderr.write('No se pudo completar una importación o exportación.\n'));
      }),
    clock,
  };
  const transferRoutes = createTransferRoutes(transferDeps);

  // Asesor de la tienda: usa la bandeja y el bot de siempre por estos puertos.
  const visitorOf = async (tenantId: string, id: string) => {
    const conversation = await findVisitorConversation(conversationDeps, tenantId, id);
    if (!conversation) throw notFound();
    return conversation;
  };
  const assistantRoutes = createAssistantRoutes(
    {
      shops: {
        resolve: async (host) => {
          const store = await resolvePublishedStore(storeDeps, host);
          return { tenantId: store.tenantId, assistantEnabled: store.assistant.enabled };
        },
      },
      gate: guards,
      conversations: {
        find: (tenantId, id) => findVisitorConversation(conversationDeps, tenantId, id),
        open: (tenantId) => openVisitorConversation(conversationDeps, tenantId),
        receive: async (tenantId, id, text) => receiveVisitorMessage(conversationDeps, await visitorOf(tenantId, id), text),
        repliesAfter: (tenantId, id, messageId) => repliesAfter(conversationDeps, tenantId, id, messageId),
        message: (tenantId, id, messageId) => recentMessage(conversationDeps, tenantId, id, messageId),
        handoff: async (tenantId, id) => requestVisitorHandoff(conversationDeps, await visitorOf(tenantId, id)),
      },
      bot: { respond: (tenantId, conversationId) => runBotForConversation(botDeps, tenantId, conversationId) },
      live: {
        subscribe: (tenantId, listener) =>
          eventBus.subscribe(tenantId, (event) => {
            if (typeof event.data === 'object' && 'messageId' in event.data) listener(event.data);
          }),
      },
      limiter,
      secret: config.CODE_HASH_SECRET,
    },
    { cookieSecure: config.COOKIE_SECURE, maxStreamMs: config.ASSISTANT_EVENTS_MAX_STREAM_SECONDS * 1000 },
  );

  // Pipeline: se calcula con las conversaciones, sus pedidos y sus cobros.
  const toSource = (conversation: ConversationRecord): OpportunitySource => ({
    conversationId: conversation.id,
    contactId: conversation.contactId,
    contactName: conversation.contactName,
    contactPhone: conversation.contactPhone,
    handoffReason: conversation.handoffReason,
    unreplied: conversation.lastMessageDirection === 'inbound' || conversation.awaitingReplySince !== null,
    tags: conversation.tags,
    createdAt: conversation.createdAt,
    updatedAt: conversation.lastMessageAt,
  });
  const crmDeps: CrmDeps = {
    conversations: {
      find: async (tenantId, id) => {
        const conversation = await conversationStore.find(tenantId, id);
        return conversation ? toSource(conversation) : null;
      },
      list: async (tenantId, { text, limit, cursor }) => {
        const page = await conversationStore.list(tenantId, {
          sort: 'newest',
          limit,
          ...(text ? { text: normalizeText(text) } : {}),
          ...(cursor ? { cursor } : {}),
        });
        return { items: page.items.map(toSource), next: page.next };
      },
      activity: async (tenantId, id) => {
        const { items } = await conversationStore.listMessages(tenantId, id, { limit: 10 });
        return {
          customerTexts: items.filter((message) => message.author === 'customer').map((message) => message.content),
          answered: items.some((message) => message.author === 'bot' || message.author === 'agent'),
        };
      },
    },
    orders: {
      linkedTo: async (tenantId, source) => {
        const page = await orderStore.list(tenantId, { contactId: source.contactId }, { limit: 50 });
        return Promise.all(
          page.items
            .filter((order) => order.conversationId === source.conversationId)
            .map(async (order) => ({
              paymentStatus: order.paymentStatus,
              orderStatus: order.orderStatus,
              hasPaymentLink: (await paymentDeps.attempts.findPendingByOrder(tenantId, order.id)) !== null,
            })),
        );
      },
    },
    lost: createMongoLostStore(mongo.db),
    gate: guards,
    clock,
  };
  const crmRoutes = createCrmRoutes(crmDeps);

  // Control Plane (superadministración): sesión con segundo factor, guard de permisos, Audit Log e idempotencia.
  const cpAccounts = createMongoCpAccountStore(mongo.db);
  const cpTokens = await createCpAccessTokens({
    privateKeyPem: config.JWT_PRIVATE_KEY,
    publicKeyPem: config.JWT_PUBLIC_KEY,
    issuer: config.JWT_ISSUER,
    ttlSeconds: config.CP_ACCESS_TOKEN_TTL_SECONDS,
  });
  const cpUsers = createMongoUserStore(mongo.db);
  const cpAudit = createMongoAuditStore(mongo.db);
  const cpImpersonations = createMongoImpersonationStore(mongo.db);
  // Trabajos programados: se crean antes del Control Plane (que los lista y ejecuta); los manejadores se registran al final.
  const jobs = createJobSystem({ db: mongo.db, clock });
  const cpAbuse = createMongoAbuseStore(mongo.db);
  const cpWebhookFailures = createMongoWebhookFailureStore(mongo.db);
  const cpTenantStore = createMongoTenantStore(mongo.db);
  const cpRoutes = createCpRoutes(
    {
      plans: cpPlans,
      planDefaults: {
        names: { plan_free: PLAN_CATALOG.plan_free.name, plan_pro: PLAN_CATALOG.plan_pro.name, plan_business: PLAN_CATALOG.plan_business.name },
        config: entitlementConfig,
      },
      impact: createMongoPlanImpact(mongo.db, (tenantId, now) => plansDeps.usage.current(tenantId, now), clock),
      jobs: {
        names: () => jobs.scheduledNames(),
        lastRuns: () => jobs.lastRuns(),
        queueCounts: () => jobs.queueCounts(),
        run: async (name) => {
          const startedAt = Date.now();
          try {
            const outcome = await jobs.runScheduled(name, 'manual');
            return { status: outcome?.status ?? 'skipped', durationMs: Date.now() - startedAt, error: null };
          } catch (error) {
            return { status: 'failed', durationMs: Date.now() - startedAt, error: error instanceof Error ? error.name : 'error' };
          }
        },
      },
      mailBudget: {
        snapshot: async (now) => {
          const since = new Date(now.getTime() - 86_400_000);
          return { limit: config.OTP_DAILY_BUDGET, codes: await codes.sentSince(since), invitations: await invitationMailsSince(since), bookings: null };
        },
      },
      webhookFailures: cpWebhookFailures,
      tenantOverview: createMongoTenantOverview(mongo.db),
      privacy: createMongoPrivacyStore(mongo.db),
      support: createMongoSupportStore(mongo.db),
      abuse: cpAbuse,
      users: cpUsers,
      // Invitar desde el Control Plane reutiliza la tabla de invitaciones, los tokens y el correo del módulo de equipo.
      invites: {
        invite: async ({ tenantId, email, role, inviterLabel }) => {
          const tenantName = await members.tenantName(tenantId);
          if (tenantName === null) {
            return { outcome: 'tenant_not_found' };
          }
          if (await members.findByEmail(tenantId, email)) {
            return { outcome: 'already_member' };
          }
          const now = clock.now();
          await invitations.revokeExpiredFor(tenantId, email, now);
          const { token, tokenHash } = inviteTokens.create();
          const record = {
            id: newId('inv'),
            tenantId,
            email,
            role,
            status: 'pending' as const,
            tokenHash,
            invitedByUserId: 'control-plane',
            invitedByName: inviterLabel,
            createdAt: now,
            expiresAt: new Date(now.getTime() + config.TEAM_INVITATION_TTL_DAYS * 86_400_000),
            lastSentAt: now,
            acceptedByUserId: null,
          };
          if ((await invitations.insert(record)) === 'duplicate') {
            return { outcome: 'pending' };
          }
          background(
            mail.sendTeamInvitation({
              to: email,
              inviterName: inviterLabel,
              businessName: tenantName,
              role,
              acceptUrl: `${config.APP_BASE_URL.replace(/\/+$/, '')}/accept-invitation?token=${encodeURIComponent(token)}`,
              expiresInDays: config.TEAM_INVITATION_TTL_DAYS,
            }),
          );
          return { outcome: 'sent', invitationId: record.id };
        },
      },
      impersonations: cpImpersonations,
      billing: {
        overview: (tenantId) => billingOverview(billingAdminDeps, tenantId),
        extendTrial: (tenantId, days) => extendTrial(billingAdminDeps, tenantId, days),
        setPlan: (tenantId, plan, periodDays) => setManualPlan(billingAdminDeps, tenantId, plan, periodDays),
        grantQuota: async (tenantId, input) => ({ id: (await grantQuota(billingAdminDeps, tenantId, input)).id }),
        revokeQuota: (tenantId, grantId) => revokeQuota(billingAdminDeps, tenantId, grantId),
      },
      pricing: cpPricing,
      promotions: cpPromotions,
      banners: cpBanners,
      pricingDefaults,
      handoffs: createMongoHandoffStore(mongo.db),
      panelTokens: {
        issueImpersonated: ({ userId, tenantId, role, impersonation, ttlSeconds }) =>
          accessTokens.issue({ userId, tenantId, role, impersonation }, { ttlSeconds }),
      },
      flags: cpFlags,
      sandbox: cpSandbox,
      sandboxTenants: createMongoSandboxTenantStore(mongo.db),
      sandboxSubscriptions: {
        stateOf: (tenantId) => sandboxStateOf(billingAdminDeps, tenantId),
        isGatewayManaged: (tenantId) => isGatewayManaged(billingAdminDeps, tenantId),
        setState: (tenantId, state) => setSandboxState(billingAdminDeps, tenantId, state),
        reset: (tenantId) => resetSandbox(billingAdminDeps, tenantId),
      },
      healthChecks: createHealthChecks(mongo.ping, () => performance.now()),
      environment: config.APP_ENVIRONMENT ?? (config.NODE_ENV === 'production' ? 'production' : 'sandbox'),
      design: createMongoDesignStore(mongo.db),
      accounts: cpAccounts,
      sessions: createMongoCpSessionStore(mongo.db),
      challenges: createMongoMfaChallengeStore(mongo.db),
      audit: cpAudit,
      idempotency: createMongoIdempotencyStore(mongo.db),
      metrics: createMongoMetricsStore(mongo.db),
      tenants: cpTenantStore,
      health: createMongoHealthProbe(mongo.ping),
      tokens: cpTokens,
      hasher: await createPasswordHasher(),
      refreshTokens: createRefreshTokenFactory(),
      mfaTokens: createRefreshTokenFactory(),
      cipher,
      limiter,
      clock,
      policy: { refreshTtlHours: config.CP_REFRESH_TTL_HOURS },
    },
    { tokens: cpTokens, accounts: cpAccounts },
    { cookieSecure: config.COOKIE_SECURE },
  );

  const app = buildServer({
    config,
    silent: overrides.silent,
    isReady: mongo.ping,
    publicLimiter: (ip) => enforceRateLimit(limiter, PUBLIC_ROUTES_RATE_LIMIT, ip),
    observer: createRequestObserver({ abuse: cpAbuse, failures: cpWebhookFailures, secret: config.CODE_HASH_SECRET, clock }),
    contract: { kit, modules: [authRoutes, teamRoutes, plansRoutes, catalogRoutes, storeRoutes, cartRoutes, contactRoutes, orderRoutes, paymentRoutes, conversationRoutes, panelEventsRoutes, channelRoutes, botRoutes, integrationRoutes, metricsRoutes, onboardingRoutes, bookingPanelRoutes, bookingStoreRoutes, transferRoutes, assistantRoutes, crmRoutes, cpRoutes] },
  });
  if (!overrides.files && config.FILE_STORAGE_PROVIDER === 'local') {
    registerLocalMediaRoute(app, config.FILE_LOCAL_DIR);
  }

  registerDownloadRoute(app, transferDeps, config.CODE_HASH_SECRET);

  // Trabajos: el cron de Railway llama `POST /internal/jobs/:name`; `queue` atiende la cola de reintentos.
  jobs.registry.scheduled('catalog-orphan-images', async () => {
    const summary = await cleanupOrphanImages({
      files: storage,
      references: createMongoImageReferences(mongo.db),
      state: jobs.state,
      clock,
      graceHours: config.FILE_ORPHAN_GRACE_HOURS,
      maxScan: 5000,
    });
    return { ...summary };
  });
  // Conversaciones: los adjuntos entrantes viven lo mismo que los mensajes (90 días) y luego se borran.
  jobs.registry.scheduled('conversations-expire-media', async () => ({
    ...(await expireInboundMedia({ files: privateStorage, state: jobs.state, clock, retentionDays: MEDIA_RETENTION_DAYS, maxScan: 5000 })),
  }));
  // Bot: si un reinicio del servidor cortó el turno del bot (el mensaje del cliente ya estaba guardado), este trabajo lo retoma: responde o,
  // si no puede, lo pasa a una persona. Así ningún mensaje queda esperando a un bot que ya no está.
  jobs.registry.scheduled('bot-recover-unanswered', async () => {
    const stale = await conversationStore.listStaleBotTurns(new Date(clock.now().getTime() - BOT_RECOVER_AFTER_MINUTES * 60_000), BOT_RECOVER_BATCH);
    for (const item of stale) await runBotForConversation(botDeps, item.tenantId, item.id);
    return { retaken: stale.length };
  });
  // Cobros: Wompi no avisa cuando vence una dirección de cobro, así que el servidor la cierra; y revisa las llaves cada día.
  jobs.registry.scheduled('payments-expire-attempts', async () => ({ ...(await expireStaleAttempts(paymentDeps)) }));
  // Suscripciones: Wompi no avisa cuando vence un enlace de cobro, así que el servidor lo cierra; y avisa la renovación por correo.
  jobs.registry.scheduled('billing-expire-charges', async () => ({ ...(await expireStaleCharges(billingDeps)) }));
  jobs.registry.scheduled('billing-renewal-notices', async () => ({ ...(await sendRenewalNotices(billingDeps)) }));
  // Pedidos: los que no se pagaron a tiempo se cancelan y devuelven el inventario que retenían.
  jobs.registry.scheduled('orders-cancel-unpaid', async () => ({ ...(await cancelUnpaidOrders(orderDeps)) }));
  jobs.registry.scheduled('payments-verify-providers', async () => ({ ...(await verifyConnectedProviders(paymentDeps)) }));
  // Reservas: vence las ofertas de la lista de espera y ofrece el cupo a la siguiente persona.
  jobs.registry.scheduled('bookings-expire-offers', async () => ({ ...(await expireOffers(bookingDeps, 500)) }));
  // Importaciones y exportaciones que un reinicio dejó a medias.
  jobs.registry.scheduled('data-transfer-resume', async () => ({ ...(await resumeStuckTransfers(transferDeps, 20)) }));
  registerInternalRoutes(app, { secret: config.JOBS_SECRET, jobs });
  return app;
};
