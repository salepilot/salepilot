import {
  AppError,
  authCodeInvalid,
  ERROR_CODES,
  forbidden,
  unauthenticated,
  validationFailed,
} from '../../../shared/errors.js';
import type { AuthContext, OnboardingStatus, Role, UserRecord } from '../domain/types.js';
import { checkNewPassword } from '../domain/passwordPolicy.js';
import type { PasswordHasher } from './ports.js';
import { issueSession, requireMembership, type IssuedSession, type SessionDeps } from './sessions.js';

export interface AuthDeps extends SessionDeps {
  hasher: PasswordHasher;
}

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
  input: { email: string; password: string },
): Promise<IssuedSession & { user: SessionUser }> => {
  const user = await deps.store.findUserByEmail(input.email.trim().toLowerCase());
  if (!user?.passwordHash) {
    await deps.hasher.verifyAgainstDummy(input.password);
    throw loginFailed();
  }
  if (!(await deps.hasher.verify(user.passwordHash, input.password))) {
    throw loginFailed();
  }

  return openSession(deps, user);
};

/** Abre la sesión de una persona ya autenticada, en su primer negocio. Sin negocio, el mismo 401 genérico. */
export const openSession = async (deps: AuthDeps, user: UserRecord): Promise<IssuedSession & { user: SessionUser }> => {
  const [membership] = await deps.store.listMemberships(user.id);
  if (!membership) {
    throw loginFailed();
  }
  const [tenant] = await deps.store.findTenants([membership.tenantId]);

  const session = await issueSession(deps, user, membership);
  return { ...session, user: toSessionUser(user, membership.role, membership.tenantId, tenant?.name ?? '') };
};

export interface RefreshedSession {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
}

/**
 * Rota el refresh token. Un token ya usado vuelve a presentarse solo si fue robado o copiado:
 * se revoca toda su familia para que ninguna de las dos copias siga viva.
 */
export const refresh = async (deps: AuthDeps, presentedToken: string | undefined): Promise<RefreshedSession> => {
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

  return issueSession(deps, user, membership, consumed.familyId);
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

  await logout(deps, presentedToken);
  const session = await issueSession(deps, user, target);
  return { ...session, activeTenantId: target.tenantId };
};

export type SetPasswordInput =
  | { newPassword: string; currentPassword: string }
  | { newPassword: string; reauthCode: string };

/**
 * Cambia la contraseña con la actual. El código de reautenticación (cuenta sin contraseña) depende del
 * envío de códigos por correo, que aún no existe: hasta entonces ningún código puede ser válido.
 * Al cambiar, se revocan las demás sesiones y se conserva la actual.
 */
export const setPassword = async (
  deps: AuthDeps,
  auth: AuthContext,
  presentedToken: string | undefined,
  input: SetPasswordInput,
): Promise<void> => {
  const user = await deps.store.findUserById(auth.userId);
  if (!user) {
    throw unauthenticated();
  }

  const problem = checkNewPassword(input.newPassword);
  if (problem) {
    throw validationFailed([{ field: 'newPassword', error: problem }]);
  }

  if ('reauthCode' in input) {
    throw authCodeInvalid();
  }
  if (!user.passwordHash || !(await deps.hasher.verify(user.passwordHash, input.currentPassword))) {
    throw new AppError(401, ERROR_CODES.unauthenticated, 'La contraseña actual no es correcta.');
  }

  await deps.store.updatePasswordHash(user.id, await deps.hasher.hash(input.newPassword));
  const currentFamily = presentedToken
    ? await deps.store.findRefreshTokenFamily(deps.refreshTokens.hash(presentedToken))
    : null;
  await deps.store.revokeUserFamiliesExcept(user.id, currentFamily, deps.clock.now());
};
