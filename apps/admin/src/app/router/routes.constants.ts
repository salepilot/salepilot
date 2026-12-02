import type { CpPermission } from '@salepilot/auth-rbac';
import type { IconName } from '@salepilot/ui';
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
  sandbox: '/pruebas',
  uiLab: '/laboratorio-ui',
  designAdmin: '/design-admin',
  accounts: '/cuentas',
  pricing: '/precios',
  plans: '/planes',
  operations: '/operacion',
  privacy: '/privacidad',
  support: '/soporte',
  abuse: '/abuso',
  promotions: '/promociones',
  banners: '/avisos',
  forbidden: '/sin-permiso',
} as const;

/** Ficha de un negocio. El identificador va codificado: nunca se concatena crudo en la dirección. */
export const tenantPath = (tenantId: string): string => `${CP_PATHS.tenants}/${encodeURIComponent(tenantId)}`;

export type NavBlockId = 'operation' | 'platform' | 'design' | 'system';

/** Orden de los bloques del menú. */
export const NAV_BLOCK_ORDER: readonly NavBlockId[] = ['operation', 'platform', 'design', 'system'];

export interface CpSection {
  id: 'dashboard' | 'tenants' | 'users' | 'pricing' | 'plans' | 'operations' | 'privacy' | 'support' | 'abuse' | 'promotions' | 'banners' | 'flags' | 'sandbox' | 'uiLab' | 'designAdmin' | 'audit' | 'accounts';
  path: string;
  /** Permiso que da la sección. UX solamente: el servidor decide cada petición. */
  permission: CpPermission;
  block: NavBlockId;
  icon: IconName;
  navKey: TranslationKey;
  titleKey: TranslationKey;
}

/**
 * Fuente única ruta → permiso → bloque del menú. Las guardas de ruta, el menú y los atajos del inicio leen de aquí;
 * no hay comprobaciones de permiso dispersas por las pantallas.
 */
export const CP_SECTIONS: readonly CpSection[] = [
  { id: 'dashboard', path: CP_PATHS.dashboard, permission: 'metrics:read_aggregate', block: 'operation', icon: 'LayoutDashboard', navKey: 'nav.items.dashboard', titleKey: 'routeTitles.dashboard' },
  { id: 'tenants', path: CP_PATHS.tenants, permission: 'tenant:read', block: 'operation', icon: 'Store', navKey: 'nav.items.tenants', titleKey: 'routeTitles.tenants' },
  { id: 'users', path: CP_PATHS.users, permission: 'user:read', block: 'operation', icon: 'Users', navKey: 'nav.items.users', titleKey: 'routeTitles.users' },
  { id: 'pricing', path: CP_PATHS.pricing, permission: 'billing:read', block: 'operation', icon: 'Tag', navKey: 'nav.items.pricing', titleKey: 'routeTitles.pricing' },
  { id: 'plans', path: CP_PATHS.plans, permission: 'billing:read', block: 'operation', icon: 'Layers', navKey: 'nav.items.plans', titleKey: 'routeTitles.plans' },
  { id: 'support', path: CP_PATHS.support, permission: 'support:read', block: 'operation', icon: 'LifeBuoy', navKey: 'nav.items.support', titleKey: 'routeTitles.support' },
  { id: 'privacy', path: CP_PATHS.privacy, permission: 'privacy:read', block: 'operation', icon: 'EyeOff', navKey: 'nav.items.privacy', titleKey: 'routeTitles.privacy' },
  { id: 'operations', path: CP_PATHS.operations, permission: 'ops:read', block: 'platform', icon: 'Gauge', navKey: 'nav.items.operations', titleKey: 'routeTitles.operations' },
  { id: 'abuse', path: CP_PATHS.abuse, permission: 'abuse:read', block: 'platform', icon: 'ShieldAlert', navKey: 'nav.items.abuse', titleKey: 'routeTitles.abuse' },
  { id: 'promotions', path: CP_PATHS.promotions, permission: 'billing:read', block: 'operation', icon: 'Percent', navKey: 'nav.items.promotions', titleKey: 'routeTitles.promotions' },
  { id: 'banners', path: CP_PATHS.banners, permission: 'design:read', block: 'design', icon: 'Megaphone', navKey: 'nav.items.banners', titleKey: 'routeTitles.banners' },
  { id: 'flags', path: CP_PATHS.flags, permission: 'flags:read', block: 'platform', icon: 'Flag', navKey: 'nav.items.flags', titleKey: 'routeTitles.flags' },
  { id: 'sandbox', path: CP_PATHS.sandbox, permission: 'sandbox:use', block: 'platform', icon: 'FlaskConical', navKey: 'nav.items.sandbox', titleKey: 'routeTitles.sandbox' },
  { id: 'uiLab', path: CP_PATHS.uiLab, permission: 'uilab:read', block: 'design', icon: 'Shapes', navKey: 'nav.items.uiLab', titleKey: 'routeTitles.uiLab' },
  { id: 'designAdmin', path: CP_PATHS.designAdmin, permission: 'design:read', block: 'design', icon: 'Palette', navKey: 'nav.items.designAdmin', titleKey: 'routeTitles.designAdmin' },
  { id: 'audit', path: CP_PATHS.audit, permission: 'audit:read', block: 'system', icon: 'ScrollText', navKey: 'nav.items.audit', titleKey: 'routeTitles.audit' },
  { id: 'accounts', path: CP_PATHS.accounts, permission: 'cprole:manage', block: 'system', icon: 'ShieldCheck', navKey: 'nav.items.accounts', titleKey: 'routeTitles.accounts' },
];

/** Mapa ruta → permiso derivado de `CP_SECTIONS`, para las guardas. */
export const ROUTE_PERMISSIONS: Readonly<Record<string, CpPermission>> = Object.fromEntries(
  CP_SECTIONS.map((section) => [section.path, section.permission]),
);

/** Cantidad de secciones que caben en la barra inferior móvil; el resto va en «Más». */
export const MOBILE_BAR_VISIBLE = 4;

