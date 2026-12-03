import {
  AppError,
  authRateLimited,
  ERROR_CODES,
  forbidden,
  unauthenticated,
  validationFailed,
} from '../../../shared/errors.js';
import { enforceRateLimit, type RateLimiter } from '../../../shared/rateLimit/rateLimiter.js';
import type { AuthContext, OnboardingStatus, Role, UserRecord } from '../domain/types.js';
import { LOGIN_POLICY } from '../domain/loginPolicy.js';
import { checkNewPassword } from '../domain/passwordPolicy.js';
import { MFA_POLICY } from '../domain/mfaPolicy.js';
import type { MfaChallengeStore, MfaStore } from './mfaPorts.js';
import type { LoginAttemptStore, PasswordHasher } from './ports.js';
import { issueSession, requireMembership, type IssuedSession, type SessionDeps } from './sessions.js';

export interface AuthDeps extends SessionDeps {
  hasher: PasswordHasher;
  loginAttempts: LoginAttemptStore;
  limiter: RateLimiter;
  mfa: MfaStore;
  mfaChallenges: MfaChallengeStore;
}

/** PROPUESTA (ajustable): intentos de contraseña por conexión; frena probar una misma clave en muchas cuentas. */
const LOGIN_IP_RATE_LIMIT = { scope: 'login-ip', limit: 100, windowSeconds: 900 } as const;

/**
 * Reserva el intento antes de comprobar la contraseña y responde 429 si ya no cabe: así muchas peticiones a la vez no
 * superan el tope. Un intento rechazado no se acumula (no alarga el bloqueo).
 */
export const reservePasswordAttempt = async (deps: AuthDeps, email: string): Promise<void> => {
  const now = deps.clock.now();
  const windowMs = LOGIN_POLICY.windowMinutes * 60_000;
  const attemptId = await deps.loginAttempts.recordFailure(email, now);
  const attempts = await deps.loginAttempts.failuresSince(email, new Date(now.getTime() - windowMs));
  const oldest = attempts[0];
  if (oldest && attempts.length > LOGIN_POLICY.maxFailures) {
    await deps.loginAttempts.discard(attemptId);
    throw authRateLimited((oldest.getTime() + windowMs - now.getTime()) / 1000);
  }
};

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  tenantId: string;
  companyName: string;
  avatarUrl: string | null;
}

export interface AuthProfile extends SessionUser {
  memberships: Array<{ tenantId: string; name: string; role: Role }>;
  activeTenantId: string;
  methods: { password: boolean; google: boolean; identities: Array<{ id: string; provider: 'google' }> };
  onboarding: { status: OnboardingStatus };
}

const LOGIN_FAILED_MESSAGE = 'No fue posible iniciar sesión con esos datos.';

/** El mismo error para correo inexistente, contraseña incorrecta y cuenta sin negocio. */
const loginFailed = (): AppError => new AppError(401, ERROR_CODES.unauthenticated, LOGIN_FAILED_MESSAGE);

export const toSessionUser = (user: UserRecord, role: Role, tenantId: string, companyName: string): SessionUser => ({
  id: user.id,
  email: user.email,
  fullName: user.fullName,
  role,
  tenantId,
  companyName,
  avatarUrl: user.avatarUrl,
});

export const login = async (
  deps: AuthDeps,
  input: { email: string; password: string; ip: string },
): Promise<AccessOutcome> => {
  const email = input.email.trim().toLowerCase();

  await enforceRateLimit(deps.limiter, LOGIN_IP_RATE_LIMIT, input.ip);
  // Antes de verificar la contraseña: un correo bloqueado no gasta cómputo de argon2.
  await reservePasswordAttempt(deps, email);

  const user = await deps.store.findUserByEmail(email);
  if (!user?.passwordHash) {
    await deps.hasher.verifyAgainstDummy(input.password);
    throw loginFailed();
  }
  if (!(await deps.hasher.verify(user.passwordHash, input.password))) {
    throw loginFailed();
  }

  const outcome = await openSession(deps, user);
  await deps.loginAttempts.clear(email);
  return outcome;
};

export type UserSession = IssuedSession & { user: SessionUser };

/** Resultado de un primer factor correcto: la sesión, o el reto del segundo paso (sin ningún token de sesión). */
export type AccessOutcome = ({ kind: 'session' } & UserSession) | { kind: 'mfa'; challengeToken: string; expiresIn: number };

const firstMembership = async (deps: AuthDeps, user: UserRecord) => {
  const [membership] = await deps.store.listMemberships(user.id);
  if (!membership) {
    throw loginFailed();
  }
  return membership;
};

/** Abre la sesión en el primer negocio de la persona. Solo se llama con todos los factores ya comprobados. */
export const openVerifiedSession = async (deps: AuthDeps, user: UserRecord): Promise<UserSession> => {
  const membership = await firstMembership(deps, user);
  const [tenant] = await deps.store.findTenants([membership.tenantId]);

  const session = await issueSession(deps, user, membership);
  return { ...session, user: toSessionUser(user, membership.role, membership.tenantId, tenant?.name ?? '') };
};

/**
 * Compuerta única de todo acceso (contraseña, código, Google y passkey). Con la verificación en dos pasos activada no se
 * emite sesión: se crea el reto. `strongFactor` es una passkey con verificación de usuario, que ya son dos factores.
 * Sin negocio, el mismo 401 genérico.
 */
export const openSession = async (deps: AuthDeps, user: UserRecord, options: { strongFactor?: boolean } = {}): Promise<AccessOutcome> => {
  await firstMembership(deps, user);
  if (options.strongFactor !== true && (await deps.mfa.find(user.id))?.enabledAt) {
    const challenge = deps.refreshTokens.create();
    const expiresIn = MFA_POLICY.challengeTtlSeconds;
    await deps.mfaChallenges.create({
      tokenHash: challenge.tokenHash,
      userId: user.id,
      expiresAt: new Date(deps.clock.now().getTime() + expiresIn * 1000),
    });
    return { kind: 'mfa', challengeToken: challenge.token, expiresIn };
  }
  const session = await openVerifiedSession(deps, user);
  // Si la verificación se activó mientras se emitía, esta sesión escapó al cierre de las demás: se anula.
  if (options.strongFactor !== true && (await deps.mfa.find(user.id))?.enabledAt) {
    await logout(deps, session.refreshToken);
    throw loginFailed();
  }
  return { kind: 'session', ...session };
};

export interface RefreshedSession {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
}

/** Sesión renovada desde la cookie de refresh, junto con la persona a la que pertenece (para reautenticar sin access token vigente). */
export interface RenewedSession {
  userId: string;
  session: RefreshedSession;
}

/**
 * Rota el refresh token. Un token ya usado vuelve a presentarse solo si fue robado o copiado:
 * se revoca toda su familia para que ninguna de las dos copias siga viva. Devuelve también la persona
 * (`userId`): la usa `refresh` y `reauthenticateWithSession`.
 */
export const renewSession = async (deps: AuthDeps, presentedToken: string | undefined): Promise<RenewedSession> => {
  if (!presentedToken) {
    throw unauthenticated();
  }
  const tokenHash = deps.refreshTokens.hash(presentedToken);
  const now = deps.clock.now();

  const consumed = await deps.store.consumeRefreshToken(tokenHash, now);
  if (!consumed) {
    const familyId = await deps.store.findRefreshTokenFamily(tokenHash);
    if (familyId) {
      await deps.store.revokeFamily(familyId, now);
    }
    throw unauthenticated();
  }

  const user = await deps.store.findUserById(consumed.userId);
  const memberships = user ? await deps.store.listMemberships(user.id) : [];
  const membership = memberships.find((candidate) => candidate.tenantId === consumed.tenantId);
  if (!user || !membership) {
    await deps.store.revokeFamily(consumed.familyId, now);
    throw unauthenticated();
  }

  const session = await issueSession(deps, user, membership, consumed.familyId);
  // Un cierre de sesiones ocurrido durante la rotación no vio el token nuevo: se comprueba el consumido.
  if (await deps.store.isRefreshTokenRevoked(tokenHash)) {
    await deps.store.revokeFamily(consumed.familyId, deps.clock.now());
    throw unauthenticated();
  }
  return { userId: user.id, session };
};

export const refresh = async (deps: AuthDeps, presentedToken: string | undefined): Promise<RefreshedSession> => {
  const { session } = await renewSession(deps, presentedToken);
  return session;
};

/** Cierra la sesión revocando la familia del refresh token presentado, si lo hay. */
export const logout = async (deps: AuthDeps, presentedToken: string | undefined): Promise<void> => {
  if (!presentedToken) {
    return;
  }
  const familyId = await deps.store.findRefreshTokenFamily(deps.refreshTokens.hash(presentedToken));
  if (familyId) {
    await deps.store.revokeFamily(familyId, deps.clock.now());
  }
};

export const getProfile = async (deps: AuthDeps, auth: AuthContext): Promise<AuthProfile> => {
  const user = await deps.store.findUserById(auth.userId);
  if (!user) {
    throw unauthenticated();
  }
  const memberships = await deps.store.listMemberships(user.id);
  const active = requireMembership(memberships, auth.tenantId);
  const tenants = await deps.store.findTenants(memberships.map((membership) => membership.tenantId));
  const tenantById = new Map(tenants.map((tenant) => [tenant.id, tenant]));
  const activeTenant = tenantById.get(active.tenantId);

  return {
    ...toSessionUser(user, active.role, active.tenantId, activeTenant?.name ?? ''),
    memberships: memberships.map((membership) => ({
      tenantId: membership.tenantId,
      name: tenantById.get(membership.tenantId)?.name ?? '',
      role: membership.role,
    })),
    activeTenantId: active.tenantId,
    methods: {
      password: user.passwordHash !== null,
      google: user.identities.some((identity) => identity.provider === 'google'),
      identities: user.identities.map((identity) => ({ id: identity.id, provider: identity.provider })),
    },
    onboarding: { status: activeTenant?.onboardingStatus ?? 'not_started' },
  };
};

export interface SwitchedSession extends IssuedSession {
  activeTenantId: string;
}

/**
 * Cambia el negocio activo. Solo si la persona pertenece a él (403 si no). La sesión anterior se revoca
 * para que su refresh token no devuelva a la persona al negocio que dejó.
 */
export const switchTenant = async (
  deps: AuthDeps,
  auth: AuthContext,
  tenantId: string,
  presentedToken: string | undefined,
): Promise<SwitchedSession> => {
  const user = await deps.store.findUserById(auth.userId);
  if (!user) {
    throw unauthenticated();
  }
  const memberships = await deps.store.listMemberships(user.id);
  const target = memberships.find((membership) => membership.tenantId === tenantId);
  if (!target) {
    throw forbidden();
  }

  // Además del access token hace falta la cookie vigente de la misma persona: un token copiado no puede abrir una
  // sesión nueva de 30 días.
  if (!presentedToken) throw unauthenticated();
  const tokenHash = deps.refreshTokens.hash(presentedToken);
  const now = deps.clock.now();
  const consumed = await deps.store.consumeRefreshToken(tokenHash, now);
  if (!consumed) {
    const familyId = await deps.store.findRefreshTokenFamily(tokenHash);
    if (familyId) await deps.store.revokeFamily(familyId, now);
    throw unauthenticated();
  }
  await deps.store.revokeFamily(consumed.familyId, now);
  if (consumed.userId !== user.id) throw unauthenticated();
  const session = await issueSession(deps, user, target);
  return { ...session, activeTenantId: target.tenantId };
};

/** Una de dos variantes del contrato: contraseña actual, o código de reautenticación (cuenta sin contraseña). */
export type SetPasswordInput =
  | { newPassword: string; currentPassword: string }
  | { newPassword: string; reauthCode: string };

export const requireValidNewPassword = (newPassword: string): void => {
  const problem = checkNewPassword(newPassword);
  if (problem) {
    throw validationFailed([{ field: 'newPassword', error: problem }]);
  }
};

/** Guarda la contraseña nueva y cierra las demás sesiones; la actual (si se conoce) se conserva. */
export const applyNewPassword = async (
  deps: AuthDeps,
  userId: string,
  newPassword: string,
  presentedToken: string | undefined,
): Promise<void> => {
  await deps.store.updatePasswordHash(userId, await deps.hasher.hash(newPassword));
  const currentFamily = presentedToken
    ? await deps.store.findRefreshTokenFamily(deps.refreshTokens.hash(presentedToken))
    : null;
  await deps.store.revokeUserFamiliesExcept(userId, currentFamily, deps.clock.now());
  await deps.mfaChallenges.removeByUser(userId);
};

/**
 * Cambia la contraseña con la actual. La variante con código (cuenta sin contraseña) está en
 * `setPasswordWithCode`, porque necesita el envío de códigos por correo.
 */
export const setPassword = async (
  deps: AuthDeps,
  auth: AuthContext,
  presentedToken: string | undefined,
  input: { newPassword: string; currentPassword: string },
): Promise<void> => {
  const user = await deps.store.findUserById(auth.userId);
  if (!user) {
    throw unauthenticated();
  }
  requireValidNewPassword(input.newPassword);
  await reservePasswordAttempt(deps, user.email);
  if (!user.passwordHash || !(await deps.hasher.verify(user.passwordHash, input.currentPassword))) {
    throw new AppError(401, ERROR_CODES.unauthenticated, 'La contraseña actual no es correcta.');
  }
  await deps.loginAttempts.clear(user.email);
  await applyNewPassword(deps, user.id, input.newPassword, presentedToken);
};
