import type { FieldCipher } from '../shared/crypto/fieldCipher.js';
import type { AppConfig } from '../config/env.js';
import { loadContract } from '../http/contract/loader.js';
import { createRouteKit } from '../http/contract/routeKit.js';
import type { MongoConnection } from '../infrastructure/mongo/client.js';
import type { MailPort } from '../modules/auth/application/otpPorts.js';
import type { Clock } from '../modules/auth/application/ports.js';
import { ensureControlPlaneIndexes } from '../modules/controlplane/infrastructure/mongoControlPlaneStore.js';
import { createAccessTokenService } from '../modules/auth/infrastructure/crypto.js';
import { createMongoMembershipCheck, ensureAuthIndexes } from '../modules/auth/infrastructure/mongoAuthStore.js';
import { ensureLoginAttemptIndexes } from '../modules/auth/infrastructure/mongoLoginAttemptStore.js';
import { ensureCodeIndexes } from '../modules/auth/infrastructure/mongoCodeStore.js';
import { ensureSignupIndexes } from '../modules/auth/infrastructure/mongoSignupStore.js';
import { ensureOAuthStateIndexes } from '../modules/auth/infrastructure/mongoOAuthStateStore.js';
import { ensurePasskeyIndexes } from '../modules/auth/infrastructure/mongoPasskeyStore.js';
import { createMongoChannelStore, ensureChannelIndexes } from '../modules/channels/infrastructure/mongoChannelStore.js';
import { ensureCartIndexes } from '../modules/cart/infrastructure/mongoCartStore.js';
import { ensureCheckoutIndexes } from '../modules/cart/infrastructure/mongoCheckoutStore.js';
import { ensureBotIndexes } from '../modules/bot/infrastructure/mongoBotStore.js';
import { ensureConversationIndexes } from '../modules/conversations/infrastructure/mongoConversationStore.js';
import { createEventBus } from '../modules/conversations/infrastructure/eventBus.js';
import { ensureContactIndexes } from '../modules/contacts/infrastructure/mongoContactStore.js';
import { ensureOrderIndexes } from '../modules/orders/infrastructure/mongoOrderStore.js';
import { createMongoRateLimiter, ensureRateLimitIndexes } from '../infrastructure/rateLimit/mongoRateLimiter.js';
import { ensurePaymentIndexes } from '../modules/payments/infrastructure/mongoPaymentStore.js';
import { createFieldCipherFromConfig } from '../infrastructure/crypto/cipherFromConfig.js';
import { ensureStoreSettingsIndexes } from '../modules/store/infrastructure/mongoStoreSettingsStore.js';
import { ensureAppearanceIndexes } from '../modules/store/infrastructure/mongoAppearanceStore.js';
import { createFetchHttpClient } from '../infrastructure/http/fetchHttpClient.js';
import { ensureJobIndexes } from '../infrastructure/jobs/jobSystem.js';
import type { FileStorage } from '../shared/files/storage.js';
import { ensureCatalogProductIndexes } from '../modules/catalog/infrastructure/mongoProductStore.js';
import { ensureCatalogTaxonomyIndexes } from '../modules/catalog/infrastructure/mongoTaxonomyStore.js';
import { ensurePlansIndexes } from '../modules/plans/infrastructure/mongoSubscriptionStore.js';
import { createCatalogService, type CatalogService } from '../modules/plans/application/catalogService.js';
import { createMongoCatalogStore } from '../modules/plans/infrastructure/mongoCatalogStore.js';

/** Cuánto reutiliza cada instancia la lectura del catálogo de planes; un cambio local la invalida al instante. */
const PLAN_CATALOG_CACHE_MS = 5_000;
import { ensureTeamIndexes } from '../modules/team/infrastructure/mongoTeamStore.js';
import type { ComposeOverrides } from './helpers.js';
import { selectMail, selectStorage, type HttpFor } from './helpers.js';

export interface Platform {
  config: AppConfig;
  mongo: MongoConnection;
  overrides: ComposeOverrides;
  accessTokens: Awaited<ReturnType<typeof createAccessTokenService>>;
  clock: Clock;
  httpFor: HttpFor;
  mail: MailPort;
  background: (task: Promise<void>) => void;
  cipher: FieldCipher;
  channelStore: ReturnType<typeof createMongoChannelStore>;
  limiter: ReturnType<typeof createMongoRateLimiter>;
  eventBus: ReturnType<typeof createEventBus>;
  kit: ReturnType<typeof createRouteKit>;
  storage: FileStorage;
  /** Catálogo de planes vigente: lo leen los guardas de acceso y lo edita el Control Plane (misma instancia, misma caché). */
  planCatalog: CatalogService;
}

/** Piezas transversales: reloj, cliente HTTP, correo, cifrado, limitador, bus de eventos, almacenamiento y guarda de rutas. */
export const createPlatform = async (config: AppConfig, mongo: MongoConnection, overrides: ComposeOverrides): Promise<Platform> => {
  await ensureAuthIndexes(mongo.db);
  await ensureCodeIndexes(mongo.db);
  await ensureLoginAttemptIndexes(mongo.db);
  await ensureSignupIndexes(mongo.db);
  await ensureOAuthStateIndexes(mongo.db);
  await ensurePasskeyIndexes(mongo.db);
  await ensureTeamIndexes(mongo.db);
  await ensurePlansIndexes(mongo.db);
  await ensureCatalogProductIndexes(mongo.db);
  await ensureCatalogTaxonomyIndexes(mongo.db);
  await ensureStoreSettingsIndexes(mongo.db);
  await ensureAppearanceIndexes(mongo.db);
  await ensureConversationIndexes(mongo.db);
  await ensureBotIndexes(mongo.db);
  await ensureChannelIndexes(mongo.db);
  await ensureContactIndexes(mongo.db);
  await ensureOrderIndexes(mongo.db);
  await ensureCartIndexes(mongo.db);
  await ensureCheckoutIndexes(mongo.db);
  await ensureRateLimitIndexes(mongo.db);
  await ensurePaymentIndexes(mongo.db);
  await ensureJobIndexes(mongo.db);
  await ensureControlPlaneIndexes(mongo.db);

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

  const cipher = createFieldCipherFromConfig(config);
  const channelStore = createMongoChannelStore(mongo.db);
  // Un solo limitador de frecuencia (cuenta con el HMAC de la IP, nunca la IP) para el carrito y el webhook de pagos.
  const limiter = createMongoRateLimiter({ db: mongo.db, clock, secret: config.CODE_HASH_SECRET });
  const eventBus = createEventBus();
  // La guarda relee la pertenencia: un cambio de rol o una baja rigen ya, no al vencer el token de acceso.
  const kit = createRouteKit(loadContract(), accessTokens, createMongoMembershipCheck(mongo.db));
  const storage = overrides.files ?? selectStorage(config, httpFor);
  const planCatalog = createCatalogService({ store: createMongoCatalogStore(mongo.db), clock, cacheTtlMs: PLAN_CATALOG_CACHE_MS });
  return { config, mongo, overrides, accessTokens, clock, httpFor, mail, background, cipher, channelStore, limiter, eventBus, kit, storage, planCatalog };
};
