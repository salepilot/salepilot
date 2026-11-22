import { newId } from '../../../shared/ids.js';
import {
  authCodeInvalid,
  authCodeUnavailable,
  authRateLimited,
  captchaFailed,
  unauthenticated,
  validationFailed,
} from '../../../shared/errors.js';
import { OTP_POLICY, type CodePurpose } from '../domain/otpPolicy.js';
import { FEDERATED_ACCESS_POLICY } from '../domain/identityPolicy.js';
import { LOGIN_POLICY } from '../domain/loginPolicy.js';
import type { IdentityDeps } from './identityDeps.js';
import { checkNewPassword } from '../domain/passwordPolicy.js';
import type { CaptchaPort, CodeCrypto, CodeStore, MailPort } from './otpPorts.js';
import type { AuthContext, UserRecord } from '../domain/types.js';
import { applyNewPassword, openSession, requireValidNewPassword, type AuthDeps, type SessionUser } from './useCases.js';
import type { IssuedSession } from './sessions.js';

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
/** Espera sugerida cuando se agota el tope diario de correos (la que propone el contrato). */
const BUDGET_RETRY_SECONDS = 30;

export interface OtpDeps extends AuthDeps {
  codes: CodeStore;
  codeCrypto: CodeCrypto;
  mail: MailPort;
  captcha: CaptchaPort;
  /** Dirección base del panel; los enlaces de los correos salen de aquí. */
  resetBaseUrl: string;
  dailyBudget: number;
  /** Otros correos del día que comparten el tope (invitaciones del equipo); los conecta `compose.ts`. */
  otherMailsSince: (since: Date) => Promise<number>;
  /** Envía sin hacer esperar la respuesta: así el tiempo no revela si el correo tiene cuenta. */
  background: (task: Promise<void>) => void;
}

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

/** Cuota por correo: espera de 30 s entre envíos y 5 por hora. Se aplica igual a correos con y sin cuenta. */
const enforceThrottle = async (deps: OtpDeps, email: string, now: Date): Promise<void> => {
  const requests = await deps.codes.requestsSince(email, new Date(now.getTime() - HOUR_MS));
  const last = requests.at(-1);
  if (last) {
    const waitedSeconds = (now.getTime() - last.getTime()) / 1000;
    if (waitedSeconds < OTP_POLICY.resendCooldownSeconds) {
      throw authRateLimited(OTP_POLICY.resendCooldownSeconds - waitedSeconds);
    }
  }
  const oldest = requests[0];
  if (oldest && requests.length >= OTP_POLICY.maxRequestsPerHour) {
    throw authRateLimited((oldest.getTime() + HOUR_MS - now.getTime()) / 1000);
  }
};

const enforceBudget = async (deps: OtpDeps, now: Date): Promise<void> => {
  const since = new Date(now.getTime() - DAY_MS);
  const sent = (await deps.codes.sentSince(since)) + (await deps.otherMailsSince(since));
  if (sent >= deps.dailyBudget) {
    throw authCodeUnavailable(BUDGET_RETRY_SECONDS);
  }
};

const isEligible = async (deps: OtpDeps, purpose: CodePurpose, user: UserRecord | null): Promise<boolean> => {
  if (purpose === 'signup') {
    return user === null;
  }
  if (user === null) {
    return false;
  }
  return purpose === 'password_reset' || (await deps.store.listMemberships(user.id)).length > 0;
};

const sendFor = (deps: OtpDeps, purpose: CodePurpose, to: string, code: string, resetToken: string | null): Promise<void> => {
  const expiresInMinutes = OTP_POLICY.ttlMinutes;
  if (purpose === 'password_reset' && resetToken) {
    const resetUrl = `${deps.resetBaseUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;
    return deps.mail.sendPasswordReset({ to, code, resetUrl, expiresInMinutes });
  }
  return purpose === 'signup'
    ? deps.mail.sendSignupCode({ to, code, expiresInMinutes })
    : deps.mail.sendLoginCode({ to, code, expiresInMinutes });
};

/**
 * Solicita un código por correo (acceso o restablecer contraseña). Responde igual exista o no la cuenta:
 * la solicitud se registra y cuenta para la cuota en ambos casos; solo se envía correo si hay cuenta.
 */
export const requestCode = async (
  deps: OtpDeps,
  purpose: CodePurpose,
  input: { email: string; captchaToken: string; remoteIp?: string },
): Promise<void> => {
  if (!(await deps.captcha.verify(input.captchaToken, input.remoteIp))) {
    throw captchaFailed();
  }
  const email = normalizeEmail(input.email);
  const now = deps.clock.now();
  await enforceThrottle(deps, email, now);
  await enforceBudget(deps, now);

  const user = await deps.store.findUserByEmail(email);
  // Entrar con código exige tener un negocio; restablecer, basta la cuenta; registrarse, que el correo sea nuevo.
  const eligible = await isEligible(deps, purpose, user);
  await deps.codes.recordRequest({ email, at: now, sent: eligible });
  if (!eligible) {
    return;
  }

  const code = deps.codeCrypto.generateCode();
  const reset = purpose === 'password_reset' ? deps.codeCrypto.generateResetToken() : null;
  await deps.codes.issueCode({
    id: newId('cod'),
    email,
    purpose,
    codeHash: deps.codeCrypto.hashCode(email, purpose, code),
    resetTokenHash: reset?.tokenHash ?? null,
    expiresAt: new Date(now.getTime() + OTP_POLICY.ttlMinutes * 60_000),
    now,
  });

  deps.background(sendFor(deps, purpose, email, code, reset?.token ?? null));
};

/**
 * Verifica un código de 6 dígitos y lo consume. Código incorrecto, vencido, ya usado o con los 5 intentos
 * gastados dan el mismo error: no se revela cuál de los casos ocurrió.
 */
export const consumeCode = async (
  deps: OtpDeps,
  purpose: CodePurpose,
  email: string,
  code: string,
): Promise<void> => {
  const now = deps.clock.now();
  const record = await deps.codes.spendAttempt(email, purpose, now, OTP_POLICY.maxAttempts);
  if (!record || !deps.codeCrypto.equals(deps.codeCrypto.hashCode(email, purpose, code), record.codeHash)) {
    throw authCodeInvalid();
  }
  if (!(await deps.codes.consume(record.id, now))) {
    throw authCodeInvalid();
  }
};

export const verifyLoginCode = async (
  deps: OtpDeps,
  input: { email: string; code: string },
): Promise<IssuedSession & { user: SessionUser }> => {
  const email = normalizeEmail(input.email);
  await consumeCode(deps, 'login', email, input.code);
  const user = await deps.store.findUserByEmail(email);
  if (!user) {
    throw authCodeInvalid();
  }
  return openSession(deps, user);
};

/**
 * Establece la contraseña de una cuenta autenticada que no tiene una (por ejemplo, creada con Google). El código
 * es el de `/auth/forgot-password` para el correo de la sesión. Quien ya tiene contraseña debe usar la actual:
 * el código no sirve para saltársela, y el error es el mismo para no revelar el motivo.
 */
export const setPasswordWithCode = async (
  deps: OtpDeps,
  auth: AuthContext,
  presentedToken: string | undefined,
  input: { newPassword: string; reauthCode: string },
): Promise<void> => {
  const user = await deps.store.findUserById(auth.userId);
  if (!user) {
    throw unauthenticated();
  }
  requireValidNewPassword(input.newPassword);
  if (user.passwordHash !== null) {
    throw authCodeInvalid();
  }
  await consumeCode(deps, 'password_reset', normalizeEmail(user.email), input.reauthCode);
  await applyNewPassword(deps, user.id, input.newPassword, presentedToken);
};

/** Segundos que faltan para volver a intentar la clave de límite dada, o `null` si no está limitada. */
const throttleWait = async (deps: OtpDeps, key: string, maxFailures: number, windowMinutes: number): Promise<number | null> => {
  const now = deps.clock.now();
  const windowMs = windowMinutes * 60_000;
  const failures = await deps.loginAttempts.failuresSince(key, new Date(now.getTime() - windowMs));
  const oldest = failures[0];
  return oldest && failures.length >= maxFailures ? (oldest.getTime() + windowMs - now.getTime()) / 1000 : null;
};

/**
 * Comprueba el código de recuperación SIN consumirlo (se consume al restablecer). Gasta un intento del código, igual que
 * restablecer: el total de intentos por código sigue siendo 5. Todos los fallos (incorrecto, vencido, usado, sin cuenta)
 * dan el mismo `AUTH_CODE_INVALID`. Límite por IP y por correo; la IP solo se guarda como hash (en `login_attempts`, con TTL).
 */
export const verifyPasswordResetCode = async (
  deps: OtpDeps & Pick<IdentityDeps, 'identityCrypto'>,
  input: { email: string; code: string; remoteIp: string },
): Promise<void> => {
  const email = normalizeEmail(input.email);
  const ipKey = `pwverify-ip:${deps.identityCrypto.sha256(input.remoteIp)}`;
  const emailKey = `pwverify-email:${email}`;
  const ipWait = await throttleWait(deps, ipKey, FEDERATED_ACCESS_POLICY.maxFailures, FEDERATED_ACCESS_POLICY.windowMinutes);
  if (ipWait !== null) throw authRateLimited(ipWait);
  const emailWait = await throttleWait(deps, emailKey, LOGIN_POLICY.maxFailures, LOGIN_POLICY.windowMinutes);
  if (emailWait !== null) throw authRateLimited(emailWait);

  const now = deps.clock.now();
  const record = await deps.codes.spendAttempt(email, 'password_reset', now, OTP_POLICY.maxAttempts);
  if (!record || !deps.codeCrypto.equals(deps.codeCrypto.hashCode(email, 'password_reset', input.code), record.codeHash)) {
    await deps.loginAttempts.recordFailure(ipKey, now);
    await deps.loginAttempts.recordFailure(emailKey, now);
    throw authCodeInvalid();
  }
};

export type ResetPasswordInput =
  | { token: string; newPassword: string }
  | { email: string; code: string; newPassword: string };

/**
 * Restablece la contraseña con el enlace (token) o con el código. Tras cambiarla se cierran todas las
 * sesiones de la persona: quien tuviera la clave anterior no debe seguir dentro.
 */
export const resetPassword = async (deps: OtpDeps, input: ResetPasswordInput): Promise<void> => {
  const problem = checkNewPassword(input.newPassword);
  if (problem) {
    throw validationFailed([{ field: 'newPassword', error: problem }]);
  }
  const now = deps.clock.now();

  let email: string;
  if ('token' in input) {
    const record = await deps.codes.findByResetToken(deps.codeCrypto.hashResetToken(input.token), now);
    if (!record || !(await deps.codes.consume(record.id, now))) {
      throw authCodeInvalid();
    }
    email = record.email;
  } else {
    email = normalizeEmail(input.email);
    await consumeCode(deps, 'password_reset', email, input.code);
  }

  const user = await deps.store.findUserByEmail(email);
  if (!user) {
    throw authCodeInvalid();
  }
  await deps.store.updatePasswordHash(user.id, await deps.hasher.hash(input.newPassword));
  await deps.codes.invalidateAll(email, 'password_reset', now);
  await deps.store.revokeUserFamiliesExcept(user.id, null, now);
};
