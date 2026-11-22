import type { CpUserStatus } from './userTypes.js';

export const CP_USERS_POLICY = { defaultPageSize: 25, maxPageSize: 100, maxSearchLength: 100 } as const;

export type { CpUserStatus };

export const TENANT_ROLES = ['owner', 'admin', 'agent', 'viewer'] as const;
export type TenantRole = (typeof TENANT_ROLES)[number];

export interface CpUserMembership {
  tenantId: string;
  tenantName: string;
  role: TenantRole;
}

/** Persona de un negocio vista desde el plano de control. El correo se enmascara antes de responder. */
export interface CpUserRecord {
  id: string;
  email: string;
  fullName: string;
  status: CpUserStatus;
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
