import {
  LayoutDashboard,
  MessageSquareText,
  ShoppingBag,
  Users,
  Bot,
  Settings,
  CreditCard,
  HelpCircle,
  Activity,
  Palette,
  UserCheck,
  Store,
  Package,
} from 'lucide-react';
import type { TranslationKey } from '@/shared/i18n/types';
import { panelPath } from '@/shared/navigation';

export interface NavItem {
  path: string;
  labelKey: TranslationKey;
  icon: React.ElementType;
  roles?: string[]; // Roles permitidos (si se omite, accesible para todos)
}

/** Enlaces del menú en una sola lista, ordenados por flujo de trabajo. */
export const NAV_ITEMS: NavItem[] = [
  { path: panelPath.root(), labelKey: 'layout.nav.home', icon: LayoutDashboard },
  { path: panelPath.conversations(), labelKey: 'layout.nav.chats', icon: MessageSquareText },
  { path: panelPath.orders(), labelKey: 'layout.nav.orders', icon: ShoppingBag },
  { path: panelPath.contacts(), labelKey: 'layout.nav.contacts', icon: Users },
  { path: panelPath.catalog(), labelKey: 'layout.nav.catalog', icon: Package },
  { path: panelPath.storeSettings(), labelKey: 'layout.nav.store', icon: Store, roles: ['owner', 'admin', 'viewer'] },
  { path: panelPath.bot(), labelKey: 'layout.nav.bot', icon: Bot, roles: ['owner', 'admin'] },
  { path: panelPath.channels(), labelKey: 'layout.nav.channels', icon: Settings, roles: ['owner', 'admin'] },
  { path: panelPath.team(), labelKey: 'layout.nav.team', icon: UserCheck, roles: ['owner', 'admin'] },
  { path: panelPath.billing(), labelKey: 'layout.nav.plan', icon: CreditCard, roles: ['owner', 'admin'] },
  { path: panelPath.help(), labelKey: 'layout.nav.help', icon: HelpCircle },
  { path: panelPath.health(), labelKey: 'layout.nav.status', icon: Activity, roles: ['owner', 'admin'] },
  ...(import.meta.env.DEV ? [{ path: panelPath.designSystem(), labelKey: 'layout.nav.designSystem' as const, icon: Palette }] : []),
];

export const ALL_NAV_ITEMS = NAV_ITEMS;

export const isNavItemActive = (itemPath: string, pathname: string): boolean =>
  itemPath === '/' ? pathname === '/' : pathname === itemPath || pathname.startsWith(`${itemPath}/`);
