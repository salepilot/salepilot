import { AppError, forbidden, notFound, unauthenticated, validationFailed } from '../../../shared/errors.js';
import { enforceRateLimit } from '../../../shared/rateLimit/rateLimiter.js';
import { CP_LAST_SUPER_ADMIN_CODE, CP_POLICY, CP_TOTP_ISSUER } from '../domain/policy.js';
import { generateRecoveryCodes, hashRecoveryCode } from '../domain/recoveryCodes.js';
import { generateTotpSecret, otpauthUri, verifyTotp } from '../domain/totp.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import {
  isEnrollmentOpen,
  newSessionFamily,
  openSession,
  takeMfaChallenge,
  toAccountView,
  TOTP_FIELD,
  type CpAccountView,
  type CpAuthDeps,
  type CpIssuedSession,
  type RequestOrigin,
} from './authUseCases.js';

/**
 * Alta y recuperación del segundo factor del Control Plane (2026-11-22). Reglas de ciberseguridad:
 * - el alta solo existe dentro de la ventana que abre un SUPER_ADMIN (reset) o el script de operador;
 * - el secreto propuesto vive cifrado en el reto (no en la cuenta) hasta confirmarlo con un código;
 * - los códigos de recuperación se devuelven una sola vez y la base guarda solo su SHA-256;
 * - todo fallo del paso público responde el 401 genérico (sin enumeración ni detalle de qué falló).
 */

/** Códigos nuevos y sus hashes. */
const issueRecoveryCodes = (): { codes: string[]; hashes: string[] } => {
  const codes = generateRecoveryCodes(CP_POLICY.recoveryCodesCount);
  return { codes, hashes: codes.map(hashRecoveryCode) };
};

export interface CpEnrollmentStart {
  secret: string;
  otpauthUri: string;
  /** Segundos que le quedan al reto para confirmar el alta. */
  expiresIn: number;
}

/** Inicio del alta: propone (o repite, si ya se propuso con este reto) el secreto TOTP. */
export const startMfaEnrollment = async (
  deps: CpAuthDeps,
  input: { mfaToken: string },
  origin: RequestOrigin,
): Promise<CpEnrollmentStart> => {
  const { challenge, account, now } = await takeMfaChallenge(deps, input.mfaToken, 'enroll', origin);
  if (!isEnrollmentOpen(account, now)) {
    throw unauthenticated();
  }
  const stored =
    challenge.pendingTotpEnc ?? (await deps.challenges.setPendingSecret(challenge.id, deps.cipher.encrypt(TOTP_FIELD, generateTotpSecret())));
  if (stored === null) {
    throw unauthenticated();
  }
  const secret = deps.cipher.decrypt(TOTP_FIELD, stored);
  return {
    secret,
    otpauthUri: otpauthUri(CP_TOTP_ISSUER, account.email, secret),
    expiresIn: Math.max(0, Math.floor((challenge.expiresAt.getTime() - now.getTime()) / 1000)),
  };
};

/**
 * Confirmación del alta: el código debe corresponder al secreto propuesto. Activa el TOTP (atómico: solo si la cuenta
 * sigue sin él y con la ventana vigente), emite los códigos de recuperación, cierra la ventana y abre la sesión.
 */
export const confirmMfaEnrollment = async (
  deps: CpAuthDeps,
  input: { mfaToken: string; code: string },
  origin: RequestOrigin,
): Promise<CpIssuedSession & { recoveryCodes: string[] }> => {
  const { challenge, account, now } = await takeMfaChallenge(deps, input.mfaToken, 'enroll', origin);
  if (!isEnrollmentOpen(account, now) || challenge.pendingTotpEnc === null) {
    throw unauthenticated();
  }
  const step = verifyTotp(deps.cipher.decrypt(TOTP_FIELD, challenge.pendingTotpEnc), input.code, now);
  if (step === null) {
    throw unauthenticated();
  }
  // Se consume el reto antes de activar: dos confirmaciones a la vez no abren dos sesiones.
  if (!(await deps.challenges.consume(challenge.id))) {
    throw unauthenticated();
  }
  const recovery = issueRecoveryCodes();
  const activated = await deps.accounts.activateTotp(
    account.id,
    { totpSecretEnc: challenge.pendingTotpEnc, step, recoveryCodeHashes: recovery.hashes },
    now,
  );
  if (activated === null) {
    throw unauthenticated();
  }
  const session = await openSession(deps, activated, newSessionFamily(deps, now));
  await recordAudit(deps, {
    actor: { accountId: activated.id, role: activated.role },
    action: 'auth.mfa_enrolled',
    resource: { type: 'cp_account', id: activated.id, tenantId: null },
    origin,
    impersonationId: null,
    reason: null,
    summary: `Segundo factor enrolado; se emitieron ${recovery.codes.length} códigos de recuperación y se inició sesión.`,
  });
  return { ...session, recoveryCodes: recovery.codes };
};

/**
 * Regenera los códigos de recuperación de la cuenta en sesión. Exige un código TOTP vigente (no uno de recuperación):
 * quien solo tiene la sesión, o un código filtrado, no puede renovarlos. Los anteriores dejan de servir.
 */
export const regenerateRecoveryCodes = async (
  deps: CpAuthDeps,
  actor: CpRequestContext,
  input: { code: string },
  origin: RequestOrigin,
): Promise<{ recoveryCodes: string[] }> => {
  await enforceRateLimit(deps.limiter, CP_POLICY.mfaByIp, origin.ip);
  await enforceRateLimit(deps.limiter, CP_POLICY.mfaByAccount, actor.account.id);
  const account = actor.account;
  const now = deps.clock.now();
  const step = account.totpSecretEnc === null ? null : verifyTotp(deps.cipher.decrypt(TOTP_FIELD, account.totpSecretEnc), input.code, now);
  if (step === null || !(await deps.accounts.consumeTotpStep(account.id, step))) {
    throw validationFailed([{ field: 'code', error: 'El código del segundo factor no es válido o ya se usó.' }]);
  }
  const recovery = issueRecoveryCodes();
  if (!(await deps.accounts.replaceRecoveryCodes(account.id, recovery.hashes))) {
    throw unauthenticated();
  }
  await recordAudit(deps, {
    actor: { accountId: account.id, role: account.role },
    action: 'auth.recovery_codes_regenerated',
    resource: { type: 'cp_account', id: account.id, tenantId: null },
    origin,
    impersonationId: null,
    reason: null,
    summary: `Se regeneraron los códigos de recuperación (${recovery.codes.length}); los anteriores dejaron de servir.`,
  });
  return { recoveryCodes: recovery.codes };
};

/**
 * Reset del segundo factor de otra cuenta (SUPER_ADMIN, `cprole:manage`). Quita TOTP y códigos, cierra sus sesiones y
 * abre la ventana de alta. Nadie lo hace sobre su propia cuenta y no se deja el plano sin un SUPER_ADMIN con MFA activo.
 */
export const resetAccountMfa = async (
  deps: CpAuthDeps,
  actor: CpRequestContext,
  targetId: string,
  reason: string,
  origin: RequestOrigin,
): Promise<CpAccountView> => {
  if (actor.account.role !== 'SUPER_ADMIN' || targetId === actor.account.id) {
    throw forbidden();
  }
  const target = await deps.accounts.findById(targetId);
  if (target === null) {
    throw notFound();
  }
  const targetCountsAsAdmin = target.role === 'SUPER_ADMIN' && !target.disabled && target.totpSecretEnc !== null;
  if (targetCountsAsAdmin && (await deps.accounts.countActiveSuperAdminsWithMfa()) <= 1) {
    throw new AppError(409, CP_LAST_SUPER_ADMIN_CODE, 'Debe quedar al menos un superadministrador activo con segundo factor.');
  }
  const now = deps.clock.now();
  const until = new Date(now.getTime() + deps.policy.mfaEnrollWindowHours * 3_600_000);
  const updated = await deps.accounts.resetMfa(targetId, until);
  if (updated === null) {
    throw notFound();
  }
  await deps.sessions.revokeAllForAccount(targetId, now);
  await recordAudit(deps, {
    actor: { accountId: actor.account.id, role: actor.account.role },
    action: 'account.mfa_reset',
    resource: { type: 'cp_account', id: targetId, tenantId: null },
    origin,
    impersonationId: null,
    reason,
    summary: `Segundo factor restablecido; sesiones cerradas; ventana de alta de ${deps.policy.mfaEnrollWindowHours} h.`,
  });
  return toAccountView(updated, now);
};
