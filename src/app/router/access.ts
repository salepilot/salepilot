import { can, type PermissionAction as StaticPermission } from '@/shared/permissions';
import { canRole, type PermissionAction as EntitlementAction, type UserRole } from '@/shared/entitlements';

/**
 * UNA sola fuente de verdad del acceso por ruta y por enlace del menú (R10-LS-16). Es guía de experiencia: el servidor
 * decide el acceso real. Cada ruta declara un permiso (matriz de `shared/permissions`), una acción de `shared/entitlements`
 * o, solo si no existe permiso para esa pantalla, la lista de roles.
 */
export type RouteAccess =
  | { readonly permission: StaticPermission }
  | { readonly action: EntitlementAction }
  | { readonly roles: readonly UserRole[] };

const ALL_USER_ROLES: readonly UserRole[] = ['owner', 'admin', 'manager', 'agent', 'viewer'];

/** Equivalencias de rol heredadas: owner cubre admin; manager atiende como agent y como admin de lectura. */
export const roleSatisfies = (userRole: string | null | undefined, required: UserRole): boolean => {
  if (!userRole) return false;
  if (required === userRole) return true;
  if (userRole === 'owner') return required === 'admin';
  if (userRole === 'admin') return required === 'owner';
  if (userRole === 'manager') return required === 'agent' || required === 'admin';
  if (userRole === 'agent') return required === 'manager';
  return false;
};

/** `manager` no figura en la matriz estática: se evalúa como `agent`. */
// eslint-disable-next-line i18next/no-literal-string -- identificador de rol, no texto visible
const staticRole = (role: string): string => (role === 'manager' ? 'agent' : role);

/** Sin acceso declarado la ruta es de cualquier persona con sesión. */
export const isAccessAllowed = (role: string | null | undefined, access?: RouteAccess): boolean => {
  if (!access) return true;
  if (!role) return false;
  if ('permission' in access) return can(staticRole(role), access.permission);
  if ('action' in access) return canRole(role, access.action);
  return access.roles.some((required) => roleSatisfies(role, required));
};

/** Roles que tienen acceso, para explicarlo en la pantalla de acceso restringido. */
export const rolesWithAccess = (access: RouteAccess): UserRole[] =>
  ALL_USER_ROLES.filter((role) => role !== 'manager' && isAccessAllowed(role, access));

const OWNER_ADMIN: RouteAccess = { roles: ['owner', 'admin'] };

/** Acceso por pantalla del panel (ninguna entrada = cualquier persona con sesión). */
export const ROUTE_ACCESS = {
  welcome: OWNER_ADMIN,
  health: OWNER_ADMIN,
  /** Mi tienda: no existe un permiso propio todavía; owner, admin y lectura (PROPUESTA ajustable). */
  storeSettings: { roles: ['owner', 'admin', 'viewer'] },
  bot: { permission: 'bot:read' },
  channels: { permission: 'channels:read' },
  channelsConnect: { permission: 'channels:write' },
  team: { permission: 'team:read' },
  teamInvite: { permission: 'team:manage' },
  billing: { permission: 'billing:read' },
  paymentIncidents: { permission: 'payments:refund' },
  bookingNew: { action: 'manage_bookings' },
  catalogEdit: { action: 'edit_catalog' },
  /** Crear cupones: owner y admin (acción propia; `edit_catalog` deja pasar a agent y manager, que no pueden escribir cupones). */
  promotionNew: { action: 'manage_promotions' },
} as const satisfies Record<string, RouteAccess>;

