import type { IconName } from '@/shared/ui';
import type { TranslationKey } from '@/shared/i18n/types';
import { isDevelopmentMode } from '@/shared/config/env';
import { panelPath } from '@/shared/navigation';
import { ROUTE_ACCESS, type RouteAccess } from '../router/access';

export type NavGroupId = 'operation' | 'business' | 'system';

/** Tipo de insignia que puede mostrar un enlace; los valores vienen de `useNavBadges`. */
export type NavBadgeKind = 'unread' | 'pending' | 'channels' | 'ai';

export interface NavItem {
  path: string;
  labelKey: TranslationKey;
  icon: IconName;
  group: NavGroupId;
  /** Acceso del enlace (el mismo de su ruta, tabla única en router/access); si se omite, cualquier persona con sesión. */
  access?: RouteAccess;
  badge?: NavBadgeKind;
  /** Solo visible con el ambiente de desarrollo activo (se puede simular producción desde el panel). */
  devOnly?: boolean;
}

export const NAV_GROUPS: { id: NavGroupId; labelKey: TranslationKey }[] = [
  { id: 'operation', labelKey: 'layout.group.operation' },
  { id: 'business', labelKey: 'layout.group.business' },
  { id: 'system', labelKey: 'layout.group.system' },
];

/** Enlaces del menú, ordenados por bloque funcional y flujo de trabajo. */
export const NAV_ITEMS: NavItem[] = [
  { path: panelPath.root(), labelKey: 'layout.nav.home', icon: 'LayoutDashboard', group: 'operation' },
  { path: panelPath.conversations(), labelKey: 'layout.nav.chats', icon: 'MessageSquare', group: 'operation', badge: 'unread' },
  { path: panelPath.orders(), labelKey: 'layout.nav.orders', icon: 'ShoppingCart', group: 'operation', badge: 'pending' },
  { path: panelPath.bookings(), labelKey: 'layout.nav.bookings', icon: 'CalendarDays', group: 'operation' },
  { path: panelPath.contacts(), labelKey: 'layout.nav.contacts', icon: 'Users', group: 'operation' },
  { path: panelPath.catalog(), labelKey: 'layout.nav.catalog', icon: 'Package', group: 'business' },
  { path: panelPath.promotions(), labelKey: 'promotions.nav', icon: 'TicketPercent', group: 'business' },
  { path: panelPath.storeSettings(), labelKey: 'layout.nav.store', icon: 'Store', group: 'business', access: ROUTE_ACCESS.storeSettings },
  { path: panelPath.bot(), labelKey: 'layout.nav.bot', icon: 'Bot', group: 'business', access: ROUTE_ACCESS.bot, badge: 'ai' },
  { path: panelPath.channels(), labelKey: 'layout.nav.channels', icon: 'Radio', group: 'business', access: ROUTE_ACCESS.channels, badge: 'channels' },
  // `ShieldUsers` no existe en la versión instalada de lucide: ShieldCheck es el equivalente más cercano.
  { path: panelPath.team(), labelKey: 'layout.nav.team', icon: 'ShieldCheck', group: 'business', access: ROUTE_ACCESS.team },
  { path: panelPath.billing(), labelKey: 'layout.nav.plan', icon: 'CreditCard', group: 'system', access: ROUTE_ACCESS.billing },
  { path: panelPath.help(), labelKey: 'layout.nav.help', icon: 'CircleQuestionMark', group: 'system' },
  { path: panelPath.health(), labelKey: 'layout.nav.status', icon: 'Activity', group: 'system', access: ROUTE_ACCESS.health },
  ...(isDevelopmentMode
    ? [{
        path: panelPath.designSystem(),
        labelKey: 'layout.nav.designSystem' as const,
        icon: 'Palette' as const,
        group: 'system' as const,
        devOnly: true,
      }]
    : []),
];

export const ALL_NAV_ITEMS = NAV_ITEMS;

export const isNavItemActive = (itemPath: string, pathname: string): boolean =>
  itemPath === '/' ? pathname === '/' : pathname === itemPath || pathname.startsWith(`${itemPath}/`);
