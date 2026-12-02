import { CP_PERMISSIONS, type CpPermission } from './permissions';
import type { CpRole } from './roles';

const OPS_PERMISSIONS: readonly CpPermission[] = [
  'metrics:read',
  'metrics:read_aggregate',
  'tenant:read',
  'user:read',
  'user:role_change',
  'user:invite',
  'user:reset_access',
  'impersonation:start',
  'billing:read',
  'sandbox:use',
  'uilab:read',
  'flags:read',
  'audit:read',
  'ops:read',
  'privacy:read',
  'privacy:write',
  'support:read',
  'support:write',
  'abuse:read',
];

const QA_PERMISSIONS: readonly CpPermission[] = [
  'metrics:read_aggregate',
  'sandbox:use',
  'uilab:read',
  'design:read',
  'design:edit_draft',
  'flags:read',
];

/**
 * Matriz rol → permisos por defecto. Mínimo privilegio: todo lo no listado está denegado.
 * Los roles OPS_ADMIN y SUPPORT_ADMIN comparten permisos; la diferencia futura se hará aquí, no en el código.
 */
export const ROLE_PERMISSIONS: Readonly<Record<CpRole, readonly CpPermission[]>> = {
  SUPER_ADMIN: CP_PERMISSIONS,
  OPS_ADMIN: OPS_PERMISSIONS,
  SUPPORT_ADMIN: OPS_PERMISSIONS,
  UI_QA_ADMIN: QA_PERMISSIONS,
  DEVELOPER: QA_PERMISSIONS,
  // PROPUESTA (ajustable): `design:publish` no va por defecto; se concede como permiso extra a quien corresponda.
  DESIGN_ADMIN: ['uilab:read', 'design:read', 'design:edit_draft'],
};
