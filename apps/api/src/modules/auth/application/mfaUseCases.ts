import type { components } from '@salepilot/contract';
import type { FieldContext } from '../../../shared/crypto/fieldCipher.js';
import {
  AppError,
  authCodeInvalid,
  authMfaChallengeExpired,
  authRateLimited,
  ERROR_CODES,
  mfaAlreadyEnabled,
  mfaNotEnabled,
  mfaSetupExpired,
  mfaUnavailable,
  unauthenticated,
} from '../../../shared/errors.js';
import { enforceRateLimit, type RateLimitRule } from '../../../shared/rateLimit/rateLimiter.js';
import { MFA_POLICY } from '../domain/mfaPolicy.js';
import type { AuthContext, UserRecord } from '../domain/types.js';
import type { IdentityDeps } from './identityDeps.js';
import type { MfaRecord } from './mfaPorts.js';
import { requireReauth } from './otpUseCases.js';
import { openVerifiedSession, type UserSession } from './useCases.js';

export type MfaStatus = components['schemas']['MfaStatus'];
export type MfaTotpSetup = components['schemas']['MfaTotpSetup'];

/** Lo que presenta la persona: el código de la app o uno de recuperación. */
export type FactorProof = { code: string } | { recoveryCode: string };

type EnabledRecord = MfaRecord & { secretEnc: string };

/** El secreto queda atado a la persona: copiado a otra cuenta no se descifra. */
const secretContext = (userId: string): FieldContext => ({ tenantId: '__identity__', field: `auth.totpSecret:${userId}` });

const requireUser = async (deps: IdentityDeps, userId: string): Promise<UserRecord> => {
  const user = await deps.store.findUserById(userId);
  if (!user) {
    throw unauthenticated();
  }
  return user;
};

const requireAvailable = (deps: IdentityDeps): void => {
  if (!deps.mfaAvailable) {
    throw mfaUnavailable();
  }
};

/** Topes por cuenta, sin importar cuántos retos o sesiones se abran. */
const limitAccount = async (deps: IdentityDeps, userId: string, ...rules: RateLimitRule[]): Promise<void> => {
  for (const rule of rules) {
    const result = await deps.limiter.hit(rule, userId);
    if (!result.allowed) {
      throw authRateLimited(result.retryAfterSeconds);
    }
  }
};

const limitProof = (deps: IdentityDeps, userId: string, proof: FactorProof): Promise<void> =>
  'recoveryCode' in proof
    ? limitAccount(deps, userId, MFA_POLICY.recoveryByAccount)
    : limitAccount(deps, userId, MFA_POLICY.attemptsByAccount, MFA_POLICY.dailyAttemptsByAccount);

const enabledRecord = (record: MfaRecord | null): EnabledRecord | null =>
  record?.enabledAt && record.secretEnc !== null ? { ...record, secretEnc: record.secretEnc } : null;

const requireEnabled = async (deps: IdentityDeps, userId: string): Promise<EnabledRecord> => {
  const record = enabledRecord(await deps.mfa.find(userId));
  if (!record) {
    throw mfaNotEnabled();
  }
  return record;
};

/** Comprueba y gasta el factor; 400 `AUTH_CODE_INVALID` si es errado o ya se usó. */
const spendFactor = async (deps: IdentityDeps, record: EnabledRecord, proof: FactorProof): Promise<void> => {
  const now = deps.clock.now();
  if ('recoveryCode' in proof) {
    if (!(await deps.mfa.consumeRecoveryCode(record.userId, deps.mfaCrypto.hashRecoveryCode(record.userId, proof.recoveryCode)))) {
      throw authCodeInvalid();
    }
    await deps.mfa.recordEvent(record.userId, 'recovery_code_used', now);
    return;
  }
  const secret = deps.cipher.decrypt(secretContext(record.userId), record.secretEnc);
  const step = deps.mfaCrypto.verifyTotp(secret, proof.code, now, MFA_POLICY.totpWindow);
  if (step === null || !(await deps.mfa.consumeTotpStep(record.userId, step))) {
    throw authCodeInvalid();
  }
  // Tras rotar la llave maestra, el secreto pasa a la vigente en el primer uso.
  if (deps.cipher.needsRotation(record.secretEnc)) {
    await deps.mfa.reencryptSecret(record.userId, record.secretEnc, deps.cipher.encrypt(secretContext(record.userId), secret));
  }
};

const newRecoveryCodes = (deps: IdentityDeps, userId: string): { codes: string[]; hashes: string[] } => {
  const codes = deps.mfaCrypto.generateRecoveryCodes(MFA_POLICY.recoveryCodeCount);
  return { codes, hashes: codes.map((code) => deps.mfaCrypto.hashRecoveryCode(userId, code)) };
};

/** Tras cambiar el segundo factor se cierran las demás sesiones; la actual (si se conoce) se conserva. */
const closeOtherSessions = async (deps: IdentityDeps, userId: string, presentedToken: string | undefined): Promise<void> => {
  const familyId = presentedToken ? await deps.store.findRefreshTokenFamily(deps.refreshTokens.hash(presentedToken)) : null;
  await deps.store.revokeUserFamiliesExcept(userId, familyId, deps.clock.now());
};

/** Aviso por otro canal (OWASP). El texto lo compone el servidor, sin datos escritos por nadie. */
const notify = (deps: IdentityDeps, user: UserRecord, change: string): void => {
  deps.background(
    deps.mail.sendPlatformNotice({
      to: user.email,
      subject: 'Cambio en la seguridad de tu cuenta',
      text: `${change} Si no fuiste tú, cambia tu contraseña y escribe a soporte.`,
    }),
  );
};

export const mfaStatus = async (deps: IdentityDeps, auth: AuthContext): Promise<MfaStatus> => {
  const record = enabledRecord(await deps.mfa.find(auth.userId));
  return {
    available: deps.mfaAvailable,
    enabled: record !== null,
    enabledAt: record?.enabledAt?.toISOString() ?? null,
    recoveryCodesRemaining: record?.recoveryHashes.length ?? 0,
  };
};

export const setupTotp = async (deps: IdentityDeps, auth: AuthContext, reauthToken: string): Promise<MfaTotpSetup> => {
  requireReauth(deps, auth, reauthToken);
  requireAvailable(deps);
  const user = await requireUser(deps, auth.userId);
  const secret = deps.mfaCrypto.generateSecret();
  const expiresIn = MFA_POLICY.setupTtlSeconds;
  const saved = await deps.mfa.savePending(user.id, {
    secretEnc: deps.cipher.encrypt(secretContext(user.id), secret),
    expiresAt: new Date(deps.clock.now().getTime() + expiresIn * 1000),
  });
  if (!saved) {
    throw mfaAlreadyEnabled();
  }
  const otpauthUri = deps.mfaCrypto.otpauthUri(MFA_POLICY.issuer, user.email, secret);
  return { secret, otpauthUri, qrDataUri: deps.mfaCrypto.qrDataUri(otpauthUri), expiresIn };
};

export const confirmTotp = async (
  deps: IdentityDeps,
  auth: AuthContext,
  presentedToken: string | undefined,
  code: string,
): Promise<{ recoveryCodes: string[] }> => {
  requireAvailable(deps);
  await limitAccount(deps, auth.userId, MFA_POLICY.setupByAccount);
  const user = await requireUser(deps, auth.userId);
  const record = await deps.mfa.find(user.id);
  if (record?.enabledAt) {
    throw mfaAlreadyEnabled();
  }
  const now = deps.clock.now();
  const pending = record?.pending;
  if (!pending || pending.expiresAt.getTime() <= now.getTime()) {
    throw mfaSetupExpired();
  }
  const step = deps.mfaCrypto.verifyTotp(deps.cipher.decrypt(secretContext(user.id), pending.secretEnc), code, now, MFA_POLICY.totpWindow);
  if (step === null) {
    throw authCodeInvalid();
  }
  const { codes, hashes } = newRecoveryCodes(deps, user.id);
  if (!(await deps.mfa.activate(user.id, { secretEnc: pending.secretEnc, step, recoveryHashes: hashes, now }))) {
    throw mfaSetupExpired();
  }
  await deps.mfa.recordEvent(user.id, 'enabled', now);
  await closeOtherSessions(deps, user.id, presentedToken);
  notify(deps, user, 'Se activó la verificación en dos pasos en tu cuenta.');
  return { recoveryCodes: codes };
};

export const disableTotp = async (
  deps: IdentityDeps,
  auth: AuthContext,
  presentedToken: string | undefined,
  input: { reauthToken: string; proof: FactorProof },
): Promise<void> => {
  requireReauth(deps, auth, input.reauthToken);
  await limitProof(deps, auth.userId, input.proof);
  const user = await requireUser(deps, auth.userId);
  await spendFactor(deps, await requireEnabled(deps, user.id), input.proof);
  await deps.mfa.remove(user.id);
  await deps.mfa.recordEvent(user.id, 'disabled', deps.clock.now());
  await closeOtherSessions(deps, user.id, presentedToken);
  notify(deps, user, 'Se desactivó la verificación en dos pasos en tu cuenta.');
};

export const regenerateRecoveryCodes = async (
  deps: IdentityDeps,
  auth: AuthContext,
  input: { reauthToken: string; proof: FactorProof },
): Promise<{ recoveryCodes: string[] }> => {
  requireReauth(deps, auth, input.reauthToken);
  await limitProof(deps, auth.userId, input.proof);
  const user = await requireUser(deps, auth.userId);
  await spendFactor(deps, await requireEnabled(deps, user.id), input.proof);
  const { codes, hashes } = newRecoveryCodes(deps, user.id);
  if (!(await deps.mfa.replaceRecoveryCodes(user.id, hashes))) {
    throw mfaNotEnabled();
  }
  await deps.mfa.recordEvent(user.id, 'recovery_codes_regenerated', deps.clock.now());
  notify(deps, user, 'Se generaron códigos de recuperación nuevos para tu cuenta.');
  return { recoveryCodes: codes };
};

/** Quien falla aquí ya pasó el primer factor: tras varios fallos se registra y se avisa a la persona. */
const registerFailure = async (deps: IdentityDeps, user: UserRecord): Promise<void> => {
  if ((await deps.limiter.hit(MFA_POLICY.failuresBeforeAlert, user.id)).allowed) {
    return;
  }
  if (!(await deps.limiter.hit(MFA_POLICY.failureAlert, user.id)).allowed) {
    return;
  }
  await deps.mfa.recordEvent(user.id, 'verification_failures', deps.clock.now());
  notify(deps, user, 'Hubo varios intentos fallidos de verificación en dos pasos al entrar a tu cuenta.');
};

/** Segundo paso del acceso: gasta un intento del reto, comprueba el factor y recién entonces emite la sesión. */
export const verifyMfa = async (
  deps: IdentityDeps,
  input: { challengeToken: string | undefined; proof: FactorProof; ip: string },
): Promise<UserSession> => {
  await enforceRateLimit(deps.limiter, MFA_POLICY.attemptsByIp, input.ip);
  if (!input.challengeToken) {
    throw authMfaChallengeExpired();
  }
  const tokenHash = deps.refreshTokens.hash(input.challengeToken);
  const challenge = await deps.mfaChallenges.registerAttempt(tokenHash, deps.clock.now(), MFA_POLICY.maxAttemptsPerChallenge);
  if (!challenge) {
    throw authMfaChallengeExpired();
  }
  await limitProof(deps, challenge.userId, input.proof);
  const user = await deps.store.findUserById(challenge.userId);
  const record = user ? enabledRecord(await deps.mfa.find(user.id)) : null;
  if (!user || !record) {
    throw authMfaChallengeExpired();
  }
  try {
    await spendFactor(deps, record, input.proof);
  } catch (error) {
    // Solo un código errado: una avería del servidor no es un intento ajeno.
    if (error instanceof AppError && error.code === ERROR_CODES.authCodeInvalid) {
      await registerFailure(deps, user);
    }
    throw error;
  }
  if (!(await deps.mfaChallenges.consume(tokenHash))) {
    throw authMfaChallengeExpired();
  }
  return openVerifiedSession(deps, user);
};
