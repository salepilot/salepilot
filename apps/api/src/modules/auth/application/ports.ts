import type { AuthContext, MembershipRecord, RefreshTokenRecord, TenantRecord, UserRecord } from '../domain/types.js';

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
  revokeFamily(familyId: string, now: Date): Promise<void>;
  /** Revoca todas las sesiones de la persona salvo la indicada (la actual, si se conoce). */
  revokeUserFamiliesExcept(userId: string, keepFamilyId: string | null, now: Date): Promise<void>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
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
  issue(context: AuthContext): Promise<IssuedAccessToken>;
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
