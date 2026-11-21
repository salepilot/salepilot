import { permissionsOf, type CpPermission } from '@salepilot/auth-rbac';
import { AppError, ERROR_CODES, unauthenticated } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { enforceRateLimit, type RateLimiter } from '../../../shared/rateLimit/rateLimiter.js';
import type { Clock } from '../../../shared/clock.js';
import type { PasswordHasher, RefreshTokenFactory } from './ports.js';
import { CP_LOGIN_FAILED_MESSAGE, CP_POLICY } from '../domain/policy.js';
import { verifyTotp } from '../domain/totp.js';
import type { CpAccountRecord } from '../domain/types.js';
import { recordAudit, type AuditDeps } from './audit.js';
import type { CpAccessTokens, CpAccountStore, CpSessionStore, MfaChallengeStore } from './ports.js';

export interface CpAuthDeps extends AuditDeps {
  accounts: CpAccountStore;
  sessions: CpSessionStore;
  challenges: MfaChallengeStore;
  tokens: CpAccessTokens;
  hasher: PasswordHasher;
  refreshTokens: RefreshTokenFactory;
  /** Reutiliza el factory del panel para el token de un solo uso del segundo factor. */
  mfaTokens: RefreshTokenFactory;
  cipher: FieldCipher;
  limiter: RateLimiter;
  clock: Clock;
  policy: { refreshTtlHours: number };
}

export interface RequestOrigin {
  ip: string;
  userAgent: string;
}

/** Campo del cifrado por campo: el Control Plane no pertenece a un negocio, usa un contexto propio. */
export const TOTP_FIELD = { tenantId: '__control_plane__', field: 'cp.totpSecret' } as const;

const loginFailed = (): AppError => new AppError(401, ERROR_CODES.unauthenticated, CP_LOGIN_FAILED_MESSAGE);

export interface CpAccountView {
  id: string;
  email: string;
  fullName: string;
  role: CpAccountRecord['role'];
  permissions: CpPermission[];
  mfaEnabled: boolean;
}

export const toAccountView = (account: CpAccountRecord): CpAccountView => ({
  id: account.id,
  email: account.email,
  fullName: account.fullName,
  role: account.role,
  permissions: [...permissionsOf(account)].sort(),
  mfaEnabled: account.totpSecretEnc !== null,
});

export interface CpIssuedSession {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  account: CpAccountView;
}

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

/** Paso 1: contraseña. Siempre exige el segundo factor; nunca entrega sesión. */
export const login = async (
  deps: CpAuthDeps,
  input: { email: string; password: string },
  origin: RequestOrigin,
): Promise<{ mfaToken: string; expiresIn: number }> => {
  const email = normalizeEmail(input.email);
  await enforceRateLimit(deps.limiter, CP_POLICY.loginByIp, origin.ip);
  await enforceRateLimit(deps.limiter, CP_POLICY.loginByEmail, email);

  const account = await deps.accounts.findByEmail(email);
  // Una cuenta inexistente gasta el mismo tiempo que una real: no se distingue por la respuesta ni por la demora.
  if (account === null) {
    await deps.hasher.verifyAgainstDummy(input.password);
    throw loginFailed();
  }
  const valid = await deps.hasher.verify(account.passwordHash, input.password);
  if (!valid || account.disabled || account.totpSecretEnc === null) {
    throw loginFailed();
  }

  const { token, tokenHash } = deps.mfaTokens.create();
  const now = deps.clock.now();
  await deps.challenges.insert({
    id: newId('cpm'),
    tokenHash,
    accountId: account.id,
    expiresAt: new Date(now.getTime() + CP_POLICY.mfaTokenTtlSeconds * 1000),
    attempts: 0,
    usedAt: null,
  });
  return { mfaToken: token, expiresIn: CP_POLICY.mfaTokenTtlSeconds };
};

const openSession = async (
  deps: CpAuthDeps,
  account: CpAccountRecord,
  family: { familyId: string; expiresAt: Date },
): Promise<CpIssuedSession> => {
  const now = deps.clock.now();
  const refresh = deps.refreshTokens.create();
  await deps.sessions.insert({
    id: newId('cps'),
    accountId: account.id,
    familyId: family.familyId,
    tokenHash: refresh.tokenHash,
    expiresAt: family.expiresAt,
    usedAt: null,
    revokedAt: null,
    createdAt: now,
  });
  const access = await deps.tokens.issue({ id: account.id, role: account.role });
  return {
    accessToken: access.token,
    expiresIn: access.expiresIn,
    refreshToken: refresh.token,
    refreshExpiresAt: family.expiresAt,
    account: toAccountView(account),
  };
};

/** Paso 2: código TOTP. Valida el reto, el código (una sola vez por paso) y abre la sesión. */
export const verifyMfa = async (
  deps: CpAuthDeps,
  input: { mfaToken: string; code: string },
  origin: RequestOrigin,
): Promise<CpIssuedSession> => {
  await enforceRateLimit(deps.limiter, CP_POLICY.mfaByIp, origin.ip);
  const now = deps.clock.now();
  const challenge = await deps.challenges.registerAttempt(deps.mfaTokens.hash(input.mfaToken), now, CP_POLICY.mfaMaxAttempts);
  if (challenge === null) {
    throw unauthenticated();
  }
  const account = await deps.accounts.findById(challenge.accountId);
  if (account === null || account.disabled || account.totpSecretEnc === null) {
    throw unauthenticated();
  }
  const step = verifyTotp(deps.cipher.decrypt(TOTP_FIELD, account.totpSecretEnc), input.code, now);
  // Un código ya usado (mismo paso o anterior) se rechaza aunque sea correcto.
  if (step === null || !(await deps.accounts.consumeTotpStep(account.id, step))) {
    throw unauthenticated();
  }
  if (!(await deps.challenges.consume(challenge.id))) {
    throw unauthenticated();
  }
  const session = await openSession(deps, account, {
    familyId: newId('cpf'),
    expiresAt: new Date(now.getTime() + deps.policy.refreshTtlHours * 3_600_000),
  });
  await recordAudit(deps, {
    actor: { accountId: account.id, role: account.role },
    action: 'auth.login',
    resource: { type: 'cp_account', id: account.id, tenantId: null },
    origin,
    impersonationId: null,
    reason: null,
    summary: 'Inicio de sesión en el Control Plane con segundo factor.',
  });
  return session;
};

/**
 * Rota el refresh: el anterior queda usado y se emite uno nuevo con el mismo vencimiento absoluto. Presentar uno ya
 * usado indica robo o carrera: se revoca toda la familia y se audita.
 */
export const refresh = async (deps: CpAuthDeps, token: string | undefined, origin: RequestOrigin): Promise<CpIssuedSession> => {
  await enforceRateLimit(deps.limiter, CP_POLICY.refreshByIp, origin.ip);
  if (token === undefined || token === '') {
    throw unauthenticated();
  }
  const now = deps.clock.now();
  const session = await deps.sessions.findByTokenHash(deps.refreshTokens.hash(token));
  if (session === null || session.revokedAt !== null || session.expiresAt.getTime() <= now.getTime()) {
    throw unauthenticated();
  }
  const account = await deps.accounts.findById(session.accountId);
  if (account === null || account.disabled) {
    await deps.sessions.revokeFamily(session.familyId, now);
    throw unauthenticated();
  }
  if (session.usedAt !== null || !(await deps.sessions.markUsed(session.id, now))) {
    await deps.sessions.revokeFamily(session.familyId, now);
    await recordAudit(deps, {
      actor: { accountId: account.id, role: account.role },
      action: 'auth.refresh_reuse',
      resource: { type: 'cp_account', id: account.id, tenantId: null },
      origin,
      impersonationId: null,
      reason: null,
      summary: 'Se presentó un token de renovación ya usado; se cerró la sesión completa.',
    });
    throw unauthenticated();
  }
  return openSession(deps, account, { familyId: session.familyId, expiresAt: session.expiresAt });
};

/** Cierra la sesión: revoca la familia del refresh presentado. Idempotente: sin cookie o desconocida, no falla. */
export const logout = async (
  deps: CpAuthDeps,
  account: CpAccountRecord,
  token: string | undefined,
  origin: RequestOrigin,
): Promise<void> => {
  const now = deps.clock.now();
  const session = token ? await deps.sessions.findByTokenHash(deps.refreshTokens.hash(token)) : null;
  if (session !== null && session.accountId === account.id) {
    await deps.sessions.revokeFamily(session.familyId, now);
  }
  await recordAudit(deps, {
    actor: { accountId: account.id, role: account.role },
    action: 'auth.logout',
    resource: { type: 'cp_account', id: account.id, tenantId: null },
    origin,
    impersonationId: null,
    reason: null,
    summary: 'Cierre de sesión en el Control Plane.',
  });
};
