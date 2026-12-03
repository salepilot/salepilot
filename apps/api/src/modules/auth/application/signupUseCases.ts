import { newId } from '../../../shared/ids.js';
import { authSignupSessionExpired, validationFailed, type FieldError } from '../../../shared/errors.js';
import { checkNewPassword } from '../domain/passwordPolicy.js';
import type { UserRecord } from '../domain/types.js';
import { consumeCode, type OtpDeps } from './otpUseCases.js';
import { issueSession, type IssuedSession } from './sessions.js';
import type { InvitationGateway, SignupStore, SubscriptionGateway } from './signupPorts.js';
import { toSessionUser, type SessionUser } from './useCases.js';

/** Vigencia de la sesión de alta (la que declara el contrato: `Max-Age=900`). */
export const SIGNUP_SESSION_SECONDS = 900;
/** Una reserva sin completar se considera abandonada pasado este tiempo. */
const CLAIM_STALE_SECONDS = 60;

export interface SignupDeps extends OtpDeps {
  signups: SignupStore;
  /** Canje de invitaciones del equipo en el alta; lo implementa el módulo `team`. */
  invitations: InvitationGateway;
  /** Prueba gratuita del negocio nuevo; la implementa el módulo `plans`. */
  subscriptions: SubscriptionGateway;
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
      identity: null,
      expiresAt: new Date(now.getTime() + SIGNUP_SESSION_SECONDS * 1000),
    },
    now,
  );
  return session.token;
};

export interface CompleteSignupInput {
  fullName: string;
  /** Obligatorio sin `invitationToken`; con él no se crea negocio y se ignora. */
  businessName?: string;
  password?: string;
  invitationToken?: string;
}

const INVALID_INVITATION = 'La invitación no es válida o venció.';

const checkSignupFields = (input: CompleteSignupInput): FieldError[] => {
  const problems: FieldError[] = [];
  if (input.fullName.trim().length === 0) {
    problems.push({ field: 'fullName', error: 'Este campo es obligatorio.' });
  }
  if (input.invitationToken === undefined && (input.businessName ?? '').trim().length === 0) {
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
  try {
    // Con invitación no se crea negocio: la persona entra al de la invitación con el rol invitado.
    const invitation =
      input.invitationToken === undefined
        ? null
        : await deps.invitations.resolve(input.invitationToken, now, claimed.userId);
    if (input.invitationToken !== undefined && (!invitation || invitation.email !== claimed.email)) {
      throw validationFailed([{ field: 'invitationToken', error: INVALID_INVITATION }]);
    }
    const tenantId = invitation?.tenantId ?? claimed.tenantId;
    const role = invitation?.role ?? 'owner';
    const newBusinessName = invitation ? null : (input.businessName ?? '').trim();

    const passwordHash = input.password === undefined ? null : await deps.hasher.hash(input.password);
    const result = await deps.signups.createAccount({
      userId: claimed.userId,
      tenantId,
      membershipId: claimed.membershipId,
      email: claimed.email,
      fullName,
      businessName: newBusinessName,
      role,
      passwordHash,
      identity: claimed.identity,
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
      identities: claimed.identity ? [claimed.identity] : [],
    };
    if (invitation) {
      await deps.invitations.markAccepted(invitation.invitationId, claimed.userId, now);
    } else {
      // Solo el alta de un negocio nuevo crea la prueba; unirse por invitación no.
      await deps.subscriptions.startTrial(tenantId, now);
    }
    const companyName = newBusinessName ?? (await deps.store.findTenants([tenantId]))[0]?.name ?? '';
    // Reintento de un alta a medias cuya cuenta ya activó el segundo paso: la cookie de alta no puede saltárselo.
    if ((await deps.mfa.find(claimed.userId))?.enabledAt) {
      await deps.signups.completeSession(tokenHash, now);
      throw authSignupSessionExpired();
    }
    const session = await issueSession(deps, user, { tenantId, userId: claimed.userId, role });
    await deps.signups.completeSession(tokenHash, now);
    return { ...session, user: toSessionUser(user, role, tenantId, companyName) };
  } catch (error) {
    await deps.signups.releaseClaim(tokenHash);
    throw error;
  }
};
