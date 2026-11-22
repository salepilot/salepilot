import { createCpRoutes } from '../modules/controlplane/http/routes.js';
import { createCpAccessTokens } from '../modules/controlplane/infrastructure/cpTokens.js';
import { createMongoHealthProbe, createMongoMetricsStore } from '../modules/controlplane/infrastructure/mongoMetricsStore.js';
import { createMongoFlagStore } from '../modules/controlplane/infrastructure/mongoFlagStore.js';
import { createMongoDesignStore } from '../modules/controlplane/infrastructure/mongoDesignStore.js';
import { createMongoSandboxStore } from '../modules/controlplane/infrastructure/mongoSandboxStore.js';
import { createMongoUserStore } from '../modules/controlplane/infrastructure/mongoUserStore.js';
import { createMongoTenantStore } from '../modules/controlplane/infrastructure/mongoTenantStore.js';
import { createMongoAuditStore, createMongoCpAccountStore, createMongoCpSessionStore, createMongoIdempotencyStore, createMongoMfaChallengeStore } from '../modules/controlplane/infrastructure/mongoControlPlaneStore.js';
import { createPasswordHasher, createRefreshTokenFactory } from '../modules/auth/infrastructure/crypto.js';
import { createPlanCatalogAdmin } from './planCatalogAdmin.js';
import type { Platform } from './platform.js';

/** Control Plane (superadministración): sesión con segundo factor, guard de permisos, Audit Log e idempotencia. */
export const composeControlPlane = async (p: Platform) => {
  const { config, mongo, cipher, limiter, clock, planCatalog } = p;
  const cpAccounts = createMongoCpAccountStore(mongo.db);
  const cpTokens = await createCpAccessTokens({
    privateKeyPem: config.JWT_PRIVATE_KEY,
    publicKeyPem: config.JWT_PUBLIC_KEY,
    issuer: config.JWT_ISSUER,
    ttlSeconds: config.CP_ACCESS_TOKEN_TTL_SECONDS,
  });
  const cpRoutes = createCpRoutes(
    {
      accounts: cpAccounts,
      sessions: createMongoCpSessionStore(mongo.db),
      challenges: createMongoMfaChallengeStore(mongo.db),
      audit: createMongoAuditStore(mongo.db),
      idempotency: createMongoIdempotencyStore(mongo.db),
      metrics: createMongoMetricsStore(mongo.db),
      tenants: createMongoTenantStore(mongo.db),
      plans: createPlanCatalogAdmin(planCatalog),
      flags: createMongoFlagStore(mongo.db),
      users: createMongoUserStore(mongo.db),
      sandbox: createMongoSandboxStore(mongo.db),
      design: createMongoDesignStore(mongo.db),
      environment: config.NODE_ENV === 'production' ? 'production' : 'sandbox',
      health: createMongoHealthProbe(mongo.ping),
      tokens: cpTokens,
      hasher: await createPasswordHasher(),
      refreshTokens: createRefreshTokenFactory(),
      mfaTokens: createRefreshTokenFactory(),
      cipher,
      limiter,
      clock,
      policy: { refreshTtlHours: config.CP_REFRESH_TTL_HOURS, mfaEnrollWindowHours: config.CP_MFA_ENROLL_WINDOW_HOURS },
    },
    { tokens: cpTokens, accounts: cpAccounts },
    { cookieSecure: config.COOKIE_SECURE, allowedOrigins: config.CORS_ALLOWED_ORIGINS },
  );
  return cpRoutes;
};
