export const ROLES = ['owner', 'admin', 'agent', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

export type OnboardingStatus = 'not_started' | 'in_progress' | 'completed';

/** Identidad de la persona; vive fuera de los negocios, por eso no lleva `tenantId`. */
export interface UserRecord {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string | null;
  avatarUrl: string | null;
  /** `subject` es el identificador estable del proveedor: nunca sale por la API. */
  identities: ReadonlyArray<{ id: string; provider: 'google'; subject: string }>;
}

export interface TenantRecord {
  id: string;
  name: string;
  onboardingStatus: OnboardingStatus;
  /** Suspendido por la plataforma (Control Plane): no se abre sesión ni se opera hasta reactivarlo. */
  suspended: boolean;
}

/** Pertenencia de una persona a un negocio, con el rol que tiene allí. */
export interface MembershipRecord {
  tenantId: string;
  userId: string;
  role: Role;
}

export interface RefreshTokenRecord {
  /** SHA-256 del token opaco; el valor real solo vive en la cookie de la persona. */
  tokenHash: string;
  familyId: string;
  userId: string;
  tenantId: string;
  expiresAt: Date;
}

/** Quién hace la petición, ya verificado: sale del token, nunca del cuerpo. */
export interface AuthContext {
  userId: string;
  tenantId: string;
  role: Role;
  /** Presente solo si la sesión es una suplantación del Control Plane (claim `imp`); la guarda la comprueba en el servidor. */
  impersonation?: { id: string; mode: 'read_only' | 'read_write'; actorId: string };
}
