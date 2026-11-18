import { newId } from '../../../shared/ids.js';
import { authSignupSessionExpired, validationFailed, type FieldError } from '../../../shared/errors.js';
import { checkNewPassword } from '../domain/passwordPolicy.js';
import type { UserRecord } from '../domain/types.js';
import { consumeCode, type OtpDeps } from './otpUseCases.js';
import { issueSession, type IssuedSession } from './sessions.js';
import type { SignupStore } from './signupPorts.js';
import { toSessionUser, type SessionUser } from './useCases.js';

/** Vigencia de la sesión de alta (la que declara el contrato: `Max-Age=900`). */
export const SIGNUP_SESSION_SECONDS = 900;
/** Una reserva sin completar se considera abandonada pasado este tiempo. */
const CLAIM_STALE_SECONDS = 60;

export interface SignupDeps extends OtpDeps {
  signups: SignupStore;
  /** Versión de los términos que se registra al aceptar (los textos los aporta la gente). */
  termsVersion: string;
}

/** Verifica el código de registro y abre la sesión de alta. Devuelve el valor opaco de la cookie. */
export const verifySignupCode = async (deps: SignupDeps, input: { email: string; code: string }): Promise<string> => {
  const email = input.email.trim().toLowerCase();
  await consumeCode(deps, 'signup', email, input.code);

  const now = deps.clock.now();
  const session = deps.refreshTokens.create();
  await deps.signups.createSession(
    {
      tokenHash: session.tokenHash,
      email,
      userId: newId('usr'),
      tenantId: newId('ten'),
      membershipId: newId('mem'),
      expiresAt: new Date(now.getTime() + SIGNUP_SESSION_SECONDS * 1000),
    },
    now,
  );
  return session.token;
};

export interface CompleteSignupInput {
  fullName: string;
  businessName: string;
  password?: string;
}

const checkSignupFields = (input: CompleteSignupInput): FieldError[] => {
  const problems: FieldError[] = [];
  if (input.fullName.trim().length === 0) {
    problems.push({ field: 'fullName', error: 'Este campo es obligatorio.' });
  }
  if (input.businessName.trim().length === 0) {
    problems.push({ field: 'businessName', error: 'Este campo es obligatorio.' });
  }
  const passwordProblem = input.password === undefined ? null : checkNewPassword(input.password);
  if (passwordProblem) {
    problems.push({ field: 'password', error: passwordProblem });
  }
  return problems;
};

/**
 * Completa el alta: crea persona, negocio y pertenencia `owner`, registra los términos y abre la sesión.
 * La sesión de alta se consume solo si todo salió bien; repetir la solicitud no duplica nada.
 */
export const completeSignup = async (
  deps: SignupDeps,
  presentedToken: string | undefined,
  input: CompleteSignupInput,
): Promise<IssuedSession & { user: SessionUser }> => {
  if (!presentedToken) {
    throw authSignupSessionExpired();
  }
  // Se valida antes de reservar la sesión: un dato inválido no gasta la verificación del correo.
  const problems = checkSignupFields(input);
  if (problems.length > 0) {
    throw validationFailed(problems);
  }

  const tokenHash = deps.refreshTokens.hash(presentedToken);
  const now = deps.clock.now();
  const claimed = await deps.signups.claimSession(
    tokenHash,
    now,
    new Date(now.getTime() - CLAIM_STALE_SECONDS * 1000),
  );
  if (!claimed) {
    throw authSignupSessionExpired();
  }

  const fullName = input.fullName.trim();
  const businessName = input.businessName.trim();
  try {
    const passwordHash = input.password === undefined ? null : await deps.hasher.hash(input.password);
    const result = await deps.signups.createAccount({
      userId: claimed.userId,
      tenantId: claimed.tenantId,
      membershipId: claimed.membershipId,
      email: claimed.email,
      fullName,
      businessName,
      passwordHash,
      termsVersion: deps.termsVersion,
      now,
    });
    if (result === 'email_taken') {
      // El correo se registró por otro camino mientras tanto: la sesión ya no sirve.
      await deps.signups.completeSession(tokenHash, now);
      throw authSignupSessionExpired();
    }

    const user: UserRecord = {
      id: claimed.userId,
      email: claimed.email,
      fullName,
      passwordHash,
      avatarUrl: null,
      identities: [],
    };
    const membership = { tenantId: claimed.tenantId, userId: claimed.userId, role: 'owner' } as const;
    const session = await issueSession(deps, user, membership);
    await deps.signups.completeSession(tokenHash, now);
    return { ...session, user: toSessionUser(user, 'owner', claimed.tenantId, businessName) };
  } catch (error) {
    await deps.signups.releaseClaim(tokenHash);
    throw error;
  }
};
