/**
 * Política de «Usuarios» del Control Plane. PROPUESTA (ajustable); registrada en `docs/backend/decisiones.md`
 * («Control Plane — fases 6 a 11»).
 */
export const CP_USERS_POLICY = {
  defaultPageSize: 25,
  maxPageSize: 100,
  maxSearchLength: 100,
  /** Invitaciones desde el Control Plane: vigencia del enlace. */
  invitationTtlDays: 7,
} as const;

export type CpUserStatus = 'active' | 'invited' | 'suspended';
export type TenantRole = 'owner' | 'admin' | 'agent' | 'viewer';

export interface CpUserMembership {
  tenantId: string;
  tenantName: string;
  role: TenantRole;
  /** `true` = la persona no puede entrar a ese negocio. */
  disabled: boolean;
}

/** Persona de un negocio vista desde el plano de control. El correo completo no sale del módulo: se enmascara antes. */
export interface CpUserRecord {
  id: string;
  email: string;
  fullName: string;
  memberships: CpUserMembership[];
  lastActiveAt: Date | null;
}

export interface UserListQuery {
  q: string | null;
  tenantId: string | null;
  status: CpUserStatus | null;
  page: number;
  pageSize: number;
  /** `null` = alcance global; si no, solo personas con pertenencia en estos negocios. */
  tenantIds: readonly string[] | null;
}

/**
 * `suspended` = todas sus pertenencias están deshabilitadas; `invited` = aún no pertenece a ningún negocio
 * (alta pendiente); si no, `active`.
 */
export const userStatusOf = (memberships: readonly CpUserMembership[]): CpUserStatus => {
  if (memberships.length === 0) {
    return 'invited';
  }
  return memberships.every((membership) => membership.disabled) ? 'suspended' : 'active';
};
