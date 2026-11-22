import { createAuthRoutes } from '../modules/auth/http/routes.js';
import { createPasswordHasher, createRefreshTokenFactory } from '../modules/auth/infrastructure/crypto.js';
import { createMongoAuthStore } from '../modules/auth/infrastructure/mongoAuthStore.js';
import { createMongoLoginAttemptStore } from '../modules/auth/infrastructure/mongoLoginAttemptStore.js';
import { createMongoCodeStore } from '../modules/auth/infrastructure/mongoCodeStore.js';
import { createMongoSignupStore } from '../modules/auth/infrastructure/mongoSignupStore.js';
import { createCodeCrypto } from '../modules/auth/infrastructure/otpCrypto.js';
import { PASSKEY_POLICY } from '../modules/auth/domain/identityPolicy.js';
import { createIdentityCrypto } from '../modules/auth/infrastructure/identityCrypto.js';
import { createMongoOAuthStateStore } from '../modules/auth/infrastructure/mongoOAuthStateStore.js';
import { createMongoChallengeStore, createMongoPasskeyStore } from '../modules/auth/infrastructure/mongoPasskeyStore.js';
import { createSimpleWebAuthn } from '../modules/auth/infrastructure/simpleWebAuthn.js';
import { createInvitationGateway } from '../modules/team/application/gateway.js';
import { createTeamRoutes } from '../modules/team/http/routes.js';
import { createSubscriptionGateway } from '../modules/plans/application/gateway.js';
import { createEntitlementGuards, type PlansDeps } from '../modules/plans/application/service.js';
import { createPlansRoutes } from '../modules/plans/http/routes.js';
import { createMongoSubscriptionStore } from '../modules/plans/infrastructure/mongoSubscriptionStore.js';
import { createInviteTokens } from '../modules/team/infrastructure/crypto.js';
import { createMongoInvitationStore, createMongoMemberStore } from '../modules/team/infrastructure/mongoTeamStore.js';
import { selectCaptcha, selectGoogle } from './helpers.js';
import type { Platform } from './platform.js';

export const composeAccess = async (p: Platform) => {
  const { config, mongo, overrides, accessTokens, clock, httpFor, mail, background, channelStore, planCatalog } = p;
  const inviteTokens = createInviteTokens();
  const invitations = createMongoInvitationStore(mongo.db);
  const members = createMongoMemberStore(mongo.db);

  const subscriptions = createMongoSubscriptionStore(mongo.db);
  const plansDeps: PlansDeps = {
    store: subscriptions,
    clock,
    catalog: planCatalog,
    // Cada módulo que mide consumo se conecta aquí; lo que aún no se mide cuenta 0. Los puestos son los
    // integrantes no deshabilitados más las invitaciones vigentes (la misma cuenta que usa el equipo).
    usage: {
      current: async (tenantId, now) => ({
        seats: (await members.countActive(tenantId)) + (await invitations.countLivePending(tenantId, now)),
        channels: await channelStore.countQuota(tenantId),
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
      otherMailsSince: invitationMailsSince,
      signups: createMongoSignupStore(mongo.db),
      invitations: createInvitationGateway({ invitations, tokens: inviteTokens }),
      subscriptions: createSubscriptionGateway({ store: subscriptions, catalog: planCatalog }),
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
  return { members, invitations, authStore, guards, plansRoutes, teamRoutes, authRoutes };
};

export type Access = Awaited<ReturnType<typeof composeAccess>>;
