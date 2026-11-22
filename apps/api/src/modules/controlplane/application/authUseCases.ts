import { permissionsOf, type CpPermission } from '@salepilot/auth-rbac';
import { AppError, ERROR_CODES, unauthenticated } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { enforceRateLimit, type RateLimiter } from '../../../shared/rateLimit/rateLimiter.js';
import type { Clock } from '../../../shared/clock.js';
import type { PasswordHasher, RefreshTokenFactory } from './ports.js';
import { CP_LOGIN_FAILED_MESSAGE, CP_POLICY } from '../domain/policy.js';
import { hashRecoveryCode, isTotpCode, normalizeRecoveryCode } from '../domain/recoveryCodes.js';
import { verifyTotp } from '../domain/totp.js';
import type { CpAccountRecord, MfaChallengePurpose, MfaChallengeRecord } from '../domain/types.js';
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
  /** `mfaEnrollWindowHours`: ventana de alta que abre un reset de MFA (`CP_MFA_ENROLL_WINDOW_HOURS`). */
  policy: { refreshTtlHours: number; mfaEnrollWindowHours: number };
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
  /** Sin TOTP y con la ventana de alta vigente (tras un reset o el script de operador). */
  mfaEnrollmentOpen: boolean;
  recoveryCodesRemaining: number;
}

/** `now` decide si la ventana de alta sigue abierta: lo da el reloj del servidor, nunca el cliente. */
export const toAccountView = (account: CpAccountRecord, now: Date): CpAccountView => ({
  id: account.id,
  email: account.email,
  fullName: account.fullName,
  role: account.role,
  permissions: [...permissionsOf(account)].sort(),
  mfaEnabled: account.totpSecretEnc !== null,
  mfaEnrollmentOpen: isEnrollmentOpen(account, now),
  recoveryCodesRemaining: account.recoveryCodeHashes.length,
});

/** La cuenta puede enrolar el segundo factor: sin TOTP, habilitada y con la ventana vigente. */
export const isEnrollmentOpen = (account: CpAccountRecord, now: Date): boolean =>
  account.totpSecretEnc === null &&
  !account.disabled &&
  account.mfaEnrollmentUntil !== null &&
  account.mfaEnrollmentUntil.getTime() > now.getTime();

export interface CpIssuedSession {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  account: CpAccountView;
}

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export interface CpLoginResult {
  mfaToken: string;
  expiresIn: number;
  /** `verify`: presentar el código TOTP o uno de recuperación; `enroll`: enrolar el segundo factor (ventana vigente). */
  mfaStatus: MfaChallengePurpose;
}

/**
 * Paso 1: contraseña. Siempre exige el segundo factor; nunca entrega sesión. Una cuenta sin TOTP solo pasa si tiene la
 * ventana de alta vigente; si no, el mismo fallo genérico que una contraseña errónea (sin enumeración).
 */
export const login = async (
  deps: CpAuthDeps,
  input: { email: string; password: string },
  origin: RequestOrigin,
): Promise<CpLoginResult> => {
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
  const now = deps.clock.now();
  if (!valid || account.disabled) {
    throw loginFailed();
  }
  let purpose: MfaChallengePurpose;
  if (account.totpSecretEnc !== null) {
    purpose = 'verify';
  } else if (isEnrollmentOpen(account, now)) {
    purpose = 'enroll';
  } else {
    throw loginFailed();
  }

  const { token, tokenHash } = deps.mfaTokens.create();
  await deps.challenges.insert({
    id: newId('cpm'),
    tokenHash,
    accountId: account.id,
    purpose,
    pendingTotpEnc: null,
    expiresAt: new Date(now.getTime() + CP_POLICY.mfaTokenTtlSeconds * 1000),
    attempts: 0,
    usedAt: null,
  });
  return { mfaToken: token, expiresIn: CP_POLICY.mfaTokenTtlSeconds, mfaStatus: purpose };
};

/**
 * Cuenta un intento sobre el reto del segundo factor y lo devuelve con su cuenta, si el reto sigue vigente, es del
 * propósito pedido y la cuenta sigue habilitada. Aplica los límites por IP y por cuenta. Cualquier otro caso: 401 genérico.
 */
export const takeMfaChallenge = async (
  deps: CpAuthDeps,
  mfaToken: string,
  purpose: MfaChallengePurpose,
  origin: RequestOrigin,
): Promise<{ challenge: MfaChallengeRecord; account: CpAccountRecord; now: Date }> => {
  await enforceRateLimit(deps.limiter, CP_POLICY.mfaByIp, origin.ip);
  const now = deps.clock.now();
  const challenge = await deps.challenges.registerAttempt(deps.mfaTokens.hash(mfaToken), now, CP_POLICY.mfaMaxAttempts);
  if (challenge === null || challenge.purpose !== purpose) {
    throw unauthenticated();
  }
  await enforceRateLimit(deps.limiter, CP_POLICY.mfaByAccount, challenge.accountId);
  const account = await deps.accounts.findById(challenge.accountId);
  if (account === null || account.disabled) {
    throw unauthenticated();
  }
  return { challenge, account, now };
};

export const openSession = async (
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
    account: toAccountView(account, now),
  };
};

/** Familia nueva de refresh con el vencimiento absoluto de la política. */
export const newSessionFamily = (deps: CpAuthDeps, now: Date): { familyId: string; expiresAt: Date } => ({
  familyId: newId('cpf'),
  expiresAt: new Date(now.getTime() + deps.policy.refreshTtlHours * 3_600_000),
});

/**
 * Comprueba el segundo factor de una cuenta con TOTP: un código TOTP de 6 dígitos (una sola vez por paso) o un código de
 * recuperación (se retira de forma atómica: reutilizarlo falla). Devuelve los códigos de recuperación que quedan y si se
 * usó uno. Cualquier fallo: 401 genérico, sin decir qué parte falló.
 */
const checkSecondFactor = async (
  deps: CpAuthDeps,
  account: CpAccountRecord & { totpSecretEnc: string },
  code: string,
  now: Date,
): Promise<{ recoveryCodesRemaining: number; usedRecoveryCode: boolean }> => {
  if (isTotpCode(code)) {
    const step = verifyTotp(deps.cipher.decrypt(TOTP_FIELD, account.totpSecretEnc), code, now);
    // Un código ya usado (mismo paso o anterior) se rechaza aunque sea correcto.
    if (step === null || !(await deps.accounts.consumeTotpStep(account.id, step))) {
      throw unauthenticated();
    }
    return { recoveryCodesRemaining: account.recoveryCodeHashes.length, usedRecoveryCode: false };
  }
  const canonical = normalizeRecoveryCode(code);
  const remaining = canonical === null ? null : await deps.accounts.consumeRecoveryCode(account.id, hashRecoveryCode(canonical));
  if (remaining === null) {
    throw unauthenticated();
  }
  return { recoveryCodesRemaining: remaining, usedRecoveryCode: true };
};

const hasTotp = (account: CpAccountRecord): account is CpAccountRecord & { totpSecretEnc: string } => account.totpSecretEnc !== null;

/** Paso 2: código TOTP o de recuperación. Valida el reto, el código y abre la sesión. */
export const verifyMfa = async (
  deps: CpAuthDeps,
  input: { mfaToken: string; code: string },
  origin: RequestOrigin,
): Promise<CpIssuedSession & { recoveryCodesRemaining: number }> => {
  const { challenge, account, now } = await takeMfaChallenge(deps, input.mfaToken, 'verify', origin);
  if (!hasTotp(account)) {
    throw unauthenticated();
  }
  const factor = await checkSecondFactor(deps, account, input.code, now);
  if (!(await deps.challenges.consume(challenge.id))) {
    throw unauthenticated();
  }
  // Tras retirar un código de recuperación, la vista de la cuenta debe mostrar los que quedan.
  const current = factor.usedRecoveryCode ? ((await deps.accounts.findById(account.id)) ?? account) : account;
  const session = await openSession(deps, current, newSessionFamily(deps, now));
  if (factor.usedRecoveryCode) {
    await recordAudit(deps, {
      actor: { accountId: account.id, role: account.role },
      action: 'auth.recovery_code_used',
      resource: { type: 'cp_account', id: account.id, tenantId: null },
      origin,
      impersonationId: null,
      reason: null,
      summary: `Se usó un código de recuperación del segundo factor; quedan ${factor.recoveryCodesRemaining}.`,
    });
  }
  await recordAudit(deps, {
    actor: { accountId: account.id, role: account.role },
    action: 'auth.login',
    resource: { type: 'cp_account', id: account.id, tenantId: null },
    origin,
    impersonationId: null,
    reason: null,
    summary: factor.usedRecoveryCode
      ? 'Inicio de sesión en el Control Plane con código de recuperación.'
      : 'Inicio de sesión en el Control Plane con segundo factor.',
  });
  return { ...session, recoveryCodesRemaining: factor.recoveryCodesRemaining };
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
