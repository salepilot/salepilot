import { newId } from '../../../shared/ids.js';
import { accountNotOperational, unauthenticated } from '../../../shared/errors.js';
import type { MembershipRecord, UserRecord } from '../domain/types.js';
import type { AccessTokenService, AuthStore, Clock, RefreshTokenFactory } from './ports.js';

export interface SessionPolicy {
  refreshTtlDays: number;
}

export interface SessionDeps {
  store: AuthStore;
  accessTokens: AccessTokenService;
  refreshTokens: RefreshTokenFactory;
  clock: Clock;
  policy: SessionPolicy;
}

export interface IssuedSession {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
}

/**
 * Emite el access token y un refresh token nuevo. `familyId` solo se pasa al rotar.
 * Punto único de toda apertura de sesión (contraseña, código, Google, passkey, cambio de negocio y refresh): si la
 * plataforma suspendió el negocio, no se emite nada y responde 403 `account_not_operational`.
 */
export const issueSession = async (
  deps: SessionDeps,
  user: UserRecord,
  membership: MembershipRecord,
  familyId: string = newId('fam'),
): Promise<IssuedSession> => {
  const [tenant] = await deps.store.findTenants([membership.tenantId]);
  if (tenant?.suspended === true) {
    throw accountNotOperational();
  }
  const access = await deps.accessTokens.issue({
    userId: user.id,
    tenantId: membership.tenantId,
    role: membership.role,
  });
  const refresh = deps.refreshTokens.create();
  const refreshExpiresAt = new Date(deps.clock.now().getTime() + deps.policy.refreshTtlDays * 86_400_000);

  await deps.store.saveRefreshToken({
    tokenHash: refresh.tokenHash,
    familyId,
    userId: user.id,
    tenantId: membership.tenantId,
    expiresAt: refreshExpiresAt,
  });

  return { accessToken: access.token, expiresIn: access.expiresIn, refreshToken: refresh.token, refreshExpiresAt };
};

/** Pertenencia activa de la persona en un negocio; si ya no la tiene, la sesión deja de ser válida. */
export const requireMembership = (memberships: readonly MembershipRecord[], tenantId: string): MembershipRecord => {
  const found = memberships.find((membership) => membership.tenantId === tenantId);
  if (!found) {
    throw unauthenticated();
  }
  return found;
};
