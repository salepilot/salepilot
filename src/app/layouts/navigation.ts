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

export interface NavItem {
  path: string;
  labelKey: TranslationKey;
  icon: React.ElementType;
  roles?: string[]; // Roles permitidos (si se omite, accesible para todos)
}

/** Enlaces del menú en una sola lista, ordenados por flujo de trabajo. */
export const NAV_ITEMS: NavItem[] = [
  { path: '/', labelKey: 'layout.nav.home', icon: LayoutDashboard },
  { path: '/conversations', labelKey: 'layout.nav.chats', icon: MessageSquareText },
  { path: '/orders', labelKey: 'layout.nav.orders', icon: ShoppingBag },
  { path: '/contacts', labelKey: 'layout.nav.contacts', icon: Users },
  { path: '/catalog', labelKey: 'layout.nav.catalog', icon: Package },
  { path: '/store-settings', labelKey: 'layout.nav.store', icon: Store, roles: ['owner', 'admin', 'viewer'] },
  { path: '/bot', labelKey: 'layout.nav.bot', icon: Bot, roles: ['owner', 'admin'] },
  { path: '/channels', labelKey: 'layout.nav.channels', icon: Settings, roles: ['owner', 'admin'] },
  { path: '/team', labelKey: 'layout.nav.team', icon: UserCheck, roles: ['owner', 'admin'] },
  { path: '/billing', labelKey: 'layout.nav.plan', icon: CreditCard, roles: ['owner', 'admin'] },
  { path: '/help', labelKey: 'layout.nav.help', icon: HelpCircle },
  { path: '/health', labelKey: 'layout.nav.status', icon: Activity, roles: ['owner', 'admin'] },
  ...(import.meta.env.DEV ? [{ path: '/ui', labelKey: 'layout.nav.designSystem' as const, icon: Palette }] : []),
];

export const ALL_NAV_ITEMS = NAV_ITEMS;

export const isNavItemActive = (itemPath: string, pathname: string): boolean =>
  itemPath === '/' ? pathname === '/' : pathname === itemPath || pathname.startsWith(`${itemPath}/`);
