import type {
  AuthContext,
  MembershipRecord,
  RefreshTokenRecord,
  Role,
  TenantRecord,
  UserRecord,
} from '../domain/types.js';

export interface AuthStore {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  /** Pertenencias de la persona, de la más antigua a la más reciente. */
  listMemberships(userId: string): Promise<MembershipRecord[]>;
  findTenants(ids: readonly string[]): Promise<TenantRecord[]>;
  saveRefreshToken(record: RefreshTokenRecord): Promise<void>;
  /**
   * Consume el refresh token de forma atómica: devuelve su registro solo si estaba vigente y sin usar,
   * y lo marca como usado. Un segundo intento con el mismo token devuelve `null`.
   */
  consumeRefreshToken(tokenHash: string, now: Date): Promise<RefreshTokenRecord | null>;
  /** Familia a la que pertenece un token ya usado o vencido (para detectar reutilización). */
  findRefreshTokenFamily(tokenHash: string): Promise<string | null>;
  /** Lee a quién pertenece un refresh token vigente sin consumirlo (para verificar la identidad antes de rotar). */
  peekRefreshToken(tokenHash: string, now: Date): Promise<{ userId: string; tenantId: string; familyId: string } | null>;
  revokeFamily(familyId: string, now: Date): Promise<void>;
  isRefreshTokenRevoked(tokenHash: string): Promise<boolean>;
  /** Revoca todas las sesiones de la persona salvo la indicada (la actual, si se conoce). */
  revokeUserFamiliesExcept(userId: string, keepFamilyId: string | null, now: Date): Promise<void>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
  /** La persona que tiene vinculada esa identidad del proveedor, si la hay. */
  findUserByIdentity(provider: 'google', subject: string): Promise<UserRecord | null>;
  /**
   * Vincula la identidad. `exists`: la persona ya tiene una del proveedor. `taken`: la tiene otra persona
   * (lo garantiza un índice único, no una lectura previa).
   */
  addIdentity(userId: string, identity: { id: string; provider: 'google'; subject: string }, now: Date): Promise<'added' | 'exists' | 'taken'>;
  /** Quita la identidad de la persona; `false` si no la tenía. */
  removeIdentity(userId: string, identityId: string): Promise<boolean>;
}

/**
 * Pertenencia vigente de la persona en el negocio del token. La guarda común la usa para que un cambio de rol,
 * una desactivación o una eliminación rijan de inmediato y no cuando venza el token de acceso (hasta 15 minutos).
 */
export interface MembershipCheck {
  /** Rol actual, o `null` si ya no pertenece al negocio o está deshabilitada. */
  currentRole(tenantId: string, userId: string): Promise<Role | null>;
  /** `true` si la plataforma suspendió el negocio: sus llamadas autenticadas responden `account_not_operational`. */
  isTenantSuspended(tenantId: string): Promise<boolean>;
  /** `true` si la suplantación del Control Plane sigue vigente (no terminó ni venció). Una vencida o cerrada deja de servir al instante. */
  isImpersonationLive(impersonationId: string, now: Date): Promise<boolean>;
}

/** Contraseñas incorrectas recientes por correo; cuenta igual para correos con y sin cuenta. */
export interface LoginAttemptStore {
  /** Momentos de los fallos desde `since`, del más antiguo al más reciente. */
  failuresSince(email: string, since: Date): Promise<Date[]>;
  /** Anota un intento y devuelve su id. */
  recordFailure(email: string, at: Date): Promise<string>;
  /** Retira un intento que no llegó a comprobarse. */
  discard(attemptId: string): Promise<void>;
  /** Un acceso correcto borra los fallos del correo. */
  clear(email: string): Promise<void>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(hash: string, password: string): Promise<boolean>;
  /** Verifica contra un hash falso para que el tiempo no revele si el correo existe. */
  verifyAgainstDummy(password: string): Promise<void>;
}

export interface IssuedAccessToken {
  token: string;
  expiresIn: number;
}

export interface AccessTokenService {
  /** `ttlSeconds` acorta la vida del token (la suplantación nunca supera 15 minutos). */
  issue(context: AuthContext, options?: { ttlSeconds?: number }): Promise<IssuedAccessToken>;
  /** Devuelve el contexto si el token es válido y vigente; `null` en cualquier otro caso. */
  verify(token: string): Promise<AuthContext | null>;
}

export interface RefreshTokenFactory {
  create(): { token: string; tokenHash: string };
  hash(token: string): string;
}

export interface Clock {
  now(): Date;
}
