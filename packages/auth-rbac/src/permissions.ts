import { z } from 'zod';

/** Catálogo cerrado de permisos del Control Plane (`recurso:acción`). El servidor decide con él; la UI solo guía. */
export const CP_PERMISSIONS = [
  'metrics:read',
  'metrics:read_aggregate',
  'tenant:read',
  'tenant:suspend',
  'user:read',
  'user:role_change',
  'user:role_grant_admin',
  'user:invite',
  'user:reset_access',
  'impersonation:start',
  'billing:read',
  'billing:write',
  'sandbox:use',
  'uilab:read',
  'design:read',
  'design:edit_draft',
  'design:publish',
  'flags:read',
  'flags:write',
  'audit:read',
  'cprole:manage',
  'plans:write',
  'ops:read',
  'ops:run',
  'privacy:read',
  'privacy:write',
  'support:read',
  'support:write',
  'abuse:read',
  'abuse:block',
  'sandbox:manage',
] as const;

export const cpPermissionSchema = z.enum(CP_PERMISSIONS);
export type CpPermission = z.infer<typeof cpPermissionSchema>;

/**
 * Permisos que solo un SUPER_ADMIN ejerce por su rol y que nunca se pueden conceder como permiso extra a una cuenta
 * (mínimo privilegio: evita escalar privilegios por la vía de las concesiones individuales).
 */
export const NON_GRANTABLE_PERMISSIONS: readonly CpPermission[] = [
  'cprole:manage',
  'tenant:suspend',
  'billing:write',
  'flags:write',
  'user:role_grant_admin',
  'plans:write',
  'ops:run',
  'abuse:block',
  'sandbox:manage',
];

/** Acciones que dejan registro en el Audit Log. Cada mutación del Control Plane debe estar aquí o ser de solo lectura. */
export const AUDITED_PERMISSIONS: readonly CpPermission[] = [
  'tenant:suspend',
  'user:role_change',
  'user:role_grant_admin',
  'user:invite',
  'user:reset_access',
  'impersonation:start',
  'billing:write',
  'design:edit_draft',
  'design:publish',
  'flags:write',
  'cprole:manage',
  'plans:write',
  'ops:run',
  'privacy:write',
  'support:write',
  'abuse:block',
  'sandbox:manage',
];
