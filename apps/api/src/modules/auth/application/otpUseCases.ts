import { newId } from '../../../shared/ids.js';
import {
  authCodeInvalid,
  authCodeUnavailable,
  authRateLimited,
  AppError,
  ERROR_CODES,
  captchaFailed,
  reauthRequired,
  unauthenticated,
  validationFailed,
} from '../../../shared/errors.js';
import { OTP_POLICY, REAUTH_TTL_SECONDS, mailCeilingFor, type CodePurpose } from '../domain/otpPolicy.js';
import { checkNewPassword } from '../domain/passwordPolicy.js';
import type { CaptchaPort, CodeCrypto, CodeStore, MailPort } from './otpPorts.js';
import type { AuthContext, UserRecord } from '../domain/types.js';
import { applyNewPassword, openSession, renewSession, requireValidNewPassword, reservePasswordAttempt, type AccessOutcome, type AuthDeps, type RefreshedSession } from './useCases.js';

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

const enforceBudget = async (deps: OtpDeps, purpose: CodePurpose, now: Date): Promise<void> => {
  const since = new Date(now.getTime() - DAY_MS);
  const sent = (await deps.codes.sentSince(since)) + (await deps.otherMailsSince(since));
  // Registro y entrada no gastan la reserva de recuperación: solo `password_reset` llega al tope completo.
  if (sent >= mailCeilingFor(purpose, deps.dailyBudget)) {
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
  await enforceBudget(deps, purpose, now);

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
): Promise<AccessOutcome> => {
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

/**
 * Confirma la identidad antes de una acción sensible (agregar una passkey, vincular Google). Con contraseña: la actual. Cuenta sin
 * contraseña: el código de recuperación enviado a su correo. Mismo tope de intentos que el inicio de sesión. Devuelve un token firmado,
 * ligado a la persona y de vida corta; no cambia la sesión.
 */
export const reauthenticate = async (
  deps: OtpDeps,
  userId: string,
  proof: { currentPassword: string } | { reauthCode: string },
): Promise<{ reauthToken: string; expiresIn: number }> => {
  const user = await deps.store.findUserById(userId);
  if (!user) throw unauthenticated();
  if ('currentPassword' in proof) {
    await reservePasswordAttempt(deps, user.email);
    if (!user.passwordHash || !(await deps.hasher.verify(user.passwordHash, proof.currentPassword))) {
      throw new AppError(401, ERROR_CODES.unauthenticated, 'La contraseña actual no es correcta.');
    }
    await deps.loginAttempts.clear(user.email);
  } else {
    // El código solo sustituye a la contraseña en cuentas que no tienen una: con contraseña, el código no sirve para saltársela.
    if (user.passwordHash !== null) throw authCodeInvalid();
    await consumeCode(deps, 'password_reset', normalizeEmail(user.email), proof.reauthCode);
  }
  const expiresAt = deps.clock.now().getTime() + REAUTH_TTL_SECONDS * 1000;
  return { reauthToken: deps.codeCrypto.signReauth(user.id, expiresAt), expiresIn: REAUTH_TTL_SECONDS };
};

/**
 * Confirma la identidad con la cookie de refresh: funciona aunque el access token haya vencido. Verifica la identidad sin tocar la
 * sesión y, solo si es correcta, renueva la sesión (rota el refresh y emite un access token nuevo). Un intento fallido no la rompe.
 */
export const reauthenticateWithSession = async (
  deps: OtpDeps,
  presentedToken: string | undefined,
  proof: { currentPassword: string } | { reauthCode: string },
): Promise<{ reauthToken: string; expiresIn: number; session: RefreshedSession }> => {
  if (!presentedToken) throw unauthenticated();
  const peeked = await deps.store.peekRefreshToken(deps.refreshTokens.hash(presentedToken), deps.clock.now());
  if (!peeked) throw unauthenticated();
  const { reauthToken, expiresIn } = await reauthenticate(deps, peeked.userId, proof);
  const { session } = await renewSession(deps, presentedToken);
  return { reauthToken, expiresIn, session };
};

/** 403 `reauth_required` si el token falta, venció, está alterado o es de otra persona. */
export const requireReauth = (deps: OtpDeps, auth: AuthContext, token: string): void => {
  if (deps.codeCrypto.verifyReauth(token, deps.clock.now().getTime()) !== auth.userId) throw reauthRequired();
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
  await deps.mfaChallenges.removeByUser(user.id);
};
