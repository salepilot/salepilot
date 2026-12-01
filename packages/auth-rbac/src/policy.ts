import { ROLE_PERMISSIONS } from './matrix';
import { NON_GRANTABLE_PERMISSIONS, type CpPermission } from './permissions';
import type { CpRole } from './roles';

/** Alcance de un recurso o de una concesión: global o limitado a un tenant. */
export type Scope = { kind: 'global' } | { kind: 'tenant'; tenantId: string };

export const GLOBAL_SCOPE: Scope = { kind: 'global' };

/** Cuenta del Control Plane tal como llega de la sesión verificada en el servidor. */
export interface CpPrincipal {
  accountId: string;
  role: CpRole;
  /** Permisos concedidos aparte del rol (nunca los de `NON_GRANTABLE_PERMISSIONS`). */
  extraPermissions?: readonly CpPermission[];
  /** `global` ve todo; `tenant` restringe a esos negocios. Por defecto, global. */
  scopes?: readonly Scope[];
}

export type Decision = { allowed: true } | { allowed: false; reason: 'permission_denied' | 'scope_denied' };

export const permissionsOf = (principal: Pick<CpPrincipal, 'role' | 'extraPermissions'>): ReadonlySet<CpPermission> => {
  const granted = new Set<CpPermission>(ROLE_PERMISSIONS[principal.role]);
  for (const extra of principal.extraPermissions ?? []) {
    if (!NON_GRANTABLE_PERMISSIONS.includes(extra)) {
      granted.add(extra);
    }
  }
  return granted;
};

const scopeCovers = (grants: readonly Scope[], target: Scope): boolean =>
  grants.some((grant) => grant.kind === 'global' || (target.kind === 'tenant' && grant.tenantId === target.tenantId));

/** RBAC + ABAC: el permiso debe estar concedido y el alcance del recurso, cubierto. Se evalúa siempre en el servidor. */
export const authorize = (principal: CpPrincipal, permission: CpPermission, target: Scope = GLOBAL_SCOPE): Decision => {
  if (!permissionsOf(principal).has(permission)) {
    return { allowed: false, reason: 'permission_denied' };
  }
  if (!scopeCovers(principal.scopes ?? [GLOBAL_SCOPE], target)) {
    return { allowed: false, reason: 'scope_denied' };
  }
  return { allowed: true };
};

/** Roles de tenant que pueden otorgarse desde el Control Plane. */
export type AssignableTenantRole = 'owner' | 'admin' | 'agent' | 'viewer';

/**
 * Regla ABAC: cambiar un rol exige `user:role_change`; otorgar `owner` o `admin` exige además `user:role_grant_admin`,
 * que solo tiene SUPER_ADMIN. Así soporte no puede escalar privilegios en un negocio.
 */
export const canAssignTenantRole = (principal: CpPrincipal, role: AssignableTenantRole, target: Scope): Decision => {
  const base = authorize(principal, 'user:role_change', target);
  if (!base.allowed) {
    return base;
  }
  return role === 'owner' || role === 'admin' ? authorize(principal, 'user:role_grant_admin', target) : base;
};

/** Límites de la suplantación. PROPUESTA (ajustable): 15 min y solo lectura por defecto. */
export const IMPERSONATION_LIMITS = {
  maxDurationSeconds: 15 * 60,
  reasonMinLength: 10,
  reasonMaxLength: 500,
  defaultMode: 'read_only',
} as const;
