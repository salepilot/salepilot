import type { FastifyInstance } from 'fastify';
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
import {
  createAccessTokenService,
  createPasswordHasher,
  createRefreshTokenFactory,
} from './modules/auth/infrastructure/crypto.js';
import {
  createMongoAuthStore,
  createMongoMembershipCheck,
  ensureAuthIndexes,
} from './modules/auth/infrastructure/mongoAuthStore.js';
import {
  createMongoLoginAttemptStore,
  ensureLoginAttemptIndexes,
} from './modules/auth/infrastructure/mongoLoginAttemptStore.js';
import { createMongoCodeStore, ensureCodeIndexes } from './modules/auth/infrastructure/mongoCodeStore.js';
import { createMongoSignupStore, ensureSignupIndexes } from './modules/auth/infrastructure/mongoSignupStore.js';
import { createCodeCrypto } from './modules/auth/infrastructure/otpCrypto.js';
import { createInvitationGateway } from './modules/team/application/gateway.js';
import { createTeamRoutes } from './modules/team/http/routes.js';
import { createLocalFileStorage } from './infrastructure/files/localFileStorage.js';
import { createImageUploader } from './infrastructure/files/imageUploader.js';
import { registerLocalMediaRoute } from './infrastructure/files/mediaRoute.js';
import type { FileStorage } from './shared/files/storage.js';
import { createCatalogRoutes } from './modules/catalog/http/routes.js';
import { createHtmlSanitizer } from './modules/catalog/infrastructure/htmlSanitizer.js';
import { createMongoProductStore, ensureCatalogProductIndexes } from './modules/catalog/infrastructure/mongoProductStore.js';
import { createMongoTaxonomyStore, ensureCatalogTaxonomyIndexes } from './modules/catalog/infrastructure/mongoTaxonomyStore.js';
import { createSubscriptionGateway } from './modules/plans/application/gateway.js';
import { createEntitlementGuards, type PlansDeps } from './modules/plans/application/service.js';
import { createPlansRoutes } from './modules/plans/http/routes.js';
import { createMongoSubscriptionStore, ensurePlansIndexes } from './modules/plans/infrastructure/mongoSubscriptionStore.js';
import { createInviteTokens } from './modules/team/infrastructure/crypto.js';
import {
  createMongoInvitationStore,
  createMongoMemberStore,
  ensureTeamIndexes,
} from './modules/team/infrastructure/mongoTeamStore.js';

/** Piezas sustituibles: las pruebas inyectan un reloj fijo y adaptadores que no salen a la red. */
export interface ComposeOverrides {
  mail?: MailPort;
  captcha?: CaptchaPort;
  clock?: Clock;
  /** Pruebas: almacenamiento en memoria en lugar del disco. */
  files?: FileStorage;
  silent?: boolean;
  /** Pruebas: espera a que terminen los envíos en segundo plano. */
  background?: (task: Promise<void>) => void;
}

const selectMail = (config: AppConfig): MailPort =>
  config.MAIL_PROVIDER === 'resend' && config.RESEND_API_KEY
    ? createResendMailAdapter({ apiKey: config.RESEND_API_KEY, from: config.MAIL_FROM })
    : createLogMailAdapter();

const selectCaptcha = (config: AppConfig): CaptchaPort =>
  config.CAPTCHA_PROVIDER === 'turnstile' && config.TURNSTILE_SECRET_KEY
    ? createTurnstileAdapter(config.TURNSTILE_SECRET_KEY)
    : createOffCaptchaAdapter();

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
  await ensureTeamIndexes(mongo.db);
  await ensurePlansIndexes(mongo.db);
  await ensureCatalogProductIndexes(mongo.db);
  await ensureCatalogTaxonomyIndexes(mongo.db);

  const accessTokens = await createAccessTokenService({
    privateKeyPem: config.JWT_PRIVATE_KEY,
    publicKeyPem: config.JWT_PUBLIC_KEY,
    issuer: config.JWT_ISSUER,
    ttlSeconds: config.ACCESS_TOKEN_TTL_SECONDS,
  });

  const clock = overrides.clock ?? { now: () => new Date() };
  const mail = overrides.mail ?? selectMail(config);
  // Un envío fallido no lleva el cuerpo del correo; la persona ya recibió la respuesta de la petición.
  const background =
    overrides.background ??
    ((task: Promise<void>) => {
      task.catch(() => process.stderr.write('No se pudo enviar un correo.\n'));
    });

  const inviteTokens = createInviteTokens();
  const invitations = createMongoInvitationStore(mongo.db);
  const members = createMongoMemberStore(mongo.db);

  const subscriptions = createMongoSubscriptionStore(mongo.db);
  const plansDeps: PlansDeps = {
    store: subscriptions,
    clock,
    // Cada módulo que mide consumo se conecta aquí; lo que aún no se mide cuenta 0. Los puestos son los
    // integrantes no deshabilitados más las invitaciones vigentes (la misma cuenta que usa el equipo).
    usage: {
      current: async (tenantId, now) => ({
        seats: (await members.countActive(tenantId)) + (await invitations.countLivePending(tenantId, now)),
      }),
    },
  };
  const guards = createEntitlementGuards(plansDeps);
  const plansRoutes = createPlansRoutes(plansDeps);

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

  const authRoutes = createAuthRoutes(
    {
      store: createMongoAuthStore(mongo.db),
      accessTokens,
      refreshTokens: createRefreshTokenFactory(),
      hasher: await createPasswordHasher(),
      clock,
      policy: { refreshTtlDays: config.REFRESH_TOKEN_TTL_DAYS },
      codes,
      loginAttempts: createMongoLoginAttemptStore(mongo.db),
      otherMailsSince: invitationMailsSince,
      signups: createMongoSignupStore(mongo.db),
      invitations: createInvitationGateway({ invitations, tokens: inviteTokens }),
      subscriptions: createSubscriptionGateway({ store: subscriptions }),
      termsVersion: config.TERMS_VERSION,
      codeCrypto: createCodeCrypto(config.CODE_HASH_SECRET),
      mail,
      captcha: overrides.captcha ?? selectCaptcha(config),
      resetBaseUrl: config.APP_BASE_URL.replace(/\/+$/, ''),
      dailyBudget: config.OTP_DAILY_BUDGET,
      background,
    },
    { cookieSecure: config.COOKIE_SECURE },
  );

  // La guarda relee la pertenencia: un cambio de rol o una baja rigen ya, no al vencer el token de acceso.
  const kit = createRouteKit(loadContract(), accessTokens, createMongoMembershipCheck(mongo.db));

  // Archivos: el módulo de catálogo solo conoce `ImageService`; el proveedor (disco hoy, S3 o R2 después) se
  // elige aquí. Para pasar a S3 se agrega un adaptador de `FileStorage` y se selecciona por configuración.
  const storage =
    overrides.files ??
    createLocalFileStorage({
      dir: config.FILE_LOCAL_DIR,
      publicBaseUrl: config.FILE_PUBLIC_BASE_URL ?? `http://localhost:${config.PORT}/media`,
    });
  const catalogRoutes = createCatalogRoutes({
    products: createMongoProductStore(mongo.db),
    taxonomy: createMongoTaxonomyStore(mongo.db),
    images: createImageUploader(storage),
    sanitizer: createHtmlSanitizer(),
    gate: guards,
    clock,
  });

  const app = buildServer({
    config,
    silent: overrides.silent,
    isReady: mongo.ping,
    contract: { kit, modules: [authRoutes, teamRoutes, plansRoutes, catalogRoutes] },
  });
  if (!overrides.files) {
    registerLocalMediaRoute(app, config.FILE_LOCAL_DIR);
  }
  return app;
};
