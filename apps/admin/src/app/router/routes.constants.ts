import type { CpPermission } from '@salepilot/auth-rbac';
import type { IconName } from '@salepilot/ui';
import { isDevelopmentMode } from '@/shared/config';
import type { TranslationKey } from '@/shared/i18n';

/** Rutas del Control Plane. Nunca se registran en el router del panel ni de la tienda, ni al revés. */
export const CP_PATHS = {
  home: '/',
  access: '/acceso',
  dashboard: '/panel',
  tenants: '/negocios',
  users: '/usuarios',
  audit: '/auditoria',
  flags: '/flags',
  plans: '/planes',
  sandbox: '/pruebas',
  uiLab: '/laboratorio-ui',
  designAdmin: '/design-admin',
  accounts: '/cuentas',
  /** Seguridad de la propia cuenta (códigos de recuperación). Sin permiso propio: toda sesión la tiene. */
  accountSecurity: '/cuenta/seguridad',
  forbidden: '/sin-permiso',
} as const;

/** Editor de un plan. El identificador va codificado, igual que en la ficha de un negocio. */
export const planPath = (planId: string): string => `${CP_PATHS.plans}/${encodeURIComponent(planId)}`;

/** Ficha de un negocio. El identificador va codificado: nunca se concatena crudo en la dirección. */
export const tenantPath = (tenantId: string): string => `${CP_PATHS.tenants}/${encodeURIComponent(tenantId)}`;

export type NavBlockId = 'operation' | 'platform' | 'design' | 'system';

/** Orden de los bloques del menú. */
export const NAV_BLOCK_ORDER: readonly NavBlockId[] = ['operation', 'platform', 'design', 'system'];

export interface CpSection {
  id: 'dashboard' | 'tenants' | 'users' | 'flags' | 'plans' | 'sandbox' | 'uiLab' | 'designAdmin' | 'audit' | 'accounts';
  path: string;
  /** Permiso que da la sección. UX solamente: el servidor decide cada petición. */
  permission: CpPermission;
  block: NavBlockId;
  icon: IconName;
  navKey: TranslationKey;
  titleKey: TranslationKey;
  /** `ready` tiene pantalla real; `future` es de una fase siguiente y solo se muestra en desarrollo, desactivada. */
  phase: 'ready' | 'future';
}

/**
 * Fuente única ruta → permiso → bloque del menú. Las guardas de ruta, el menú y los atajos del inicio leen de aquí;
 * no hay comprobaciones de permiso dispersas por las pantallas.
 */
export const CP_SECTIONS: readonly CpSection[] = [
  { id: 'dashboard', path: CP_PATHS.dashboard, permission: 'metrics:read_aggregate', block: 'operation', icon: 'LayoutDashboard', navKey: 'nav.items.dashboard', titleKey: 'routeTitles.dashboard', phase: 'ready' },
  { id: 'tenants', path: CP_PATHS.tenants, permission: 'tenant:read', block: 'operation', icon: 'Store', navKey: 'nav.items.tenants', titleKey: 'routeTitles.tenants', phase: 'ready' },
  { id: 'users', path: CP_PATHS.users, permission: 'user:read', block: 'operation', icon: 'Users', navKey: 'nav.items.users', titleKey: 'routeTitles.users', phase: 'ready' },
  { id: 'flags', path: CP_PATHS.flags, permission: 'flags:read', block: 'platform', icon: 'Flag', navKey: 'nav.items.flags', titleKey: 'routeTitles.flags', phase: 'ready' },
  { id: 'plans', path: CP_PATHS.plans, permission: 'plans:read', block: 'platform', icon: 'SlidersHorizontal', navKey: 'nav.items.plans', titleKey: 'routeTitles.plans', phase: 'ready' },
  { id: 'sandbox', path: CP_PATHS.sandbox, permission: 'sandbox:use', block: 'platform', icon: 'FlaskConical', navKey: 'nav.items.sandbox', titleKey: 'routeTitles.sandbox', phase: 'ready' },
  { id: 'uiLab', path: CP_PATHS.uiLab, permission: 'uilab:read', block: 'design', icon: 'Shapes', navKey: 'nav.items.uiLab', titleKey: 'routeTitles.uiLab', phase: 'ready' },
  { id: 'designAdmin', path: CP_PATHS.designAdmin, permission: 'design:read', block: 'design', icon: 'Palette', navKey: 'nav.items.designAdmin', titleKey: 'routeTitles.designAdmin', phase: 'ready' },
  { id: 'audit', path: CP_PATHS.audit, permission: 'audit:read', block: 'system', icon: 'ScrollText', navKey: 'nav.items.audit', titleKey: 'routeTitles.audit', phase: 'ready' },
  { id: 'accounts', path: CP_PATHS.accounts, permission: 'cprole:manage', block: 'system', icon: 'ShieldCheck', navKey: 'nav.items.accounts', titleKey: 'routeTitles.accounts', phase: 'ready' },
];

/**
 * Regla «Modo desarrollo»: una sección de fase futura solo existe en desarrollo (menú, atajos y ruta). Fuera de él no
 * se muestra nada de fases futuras. Es visibilidad, no acceso: el servidor decide cada petición.
 */
export const isSectionAvailable = (section: CpSection, developmentMode: boolean = isDevelopmentMode): boolean =>
  section.phase === 'ready' || developmentMode;

/** Mapa ruta → permiso derivado de `CP_SECTIONS`, para las guardas. */
export const ROUTE_PERMISSIONS: Readonly<Record<string, CpPermission>> = Object.fromEntries(
  CP_SECTIONS.map((section) => [section.path, section.permission]),
);

/** Cantidad de secciones que caben en la barra inferior móvil; el resto va en «Más». */
export const MOBILE_BAR_VISIBLE = 4;

