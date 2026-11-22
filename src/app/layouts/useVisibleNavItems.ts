import { useSubscriptionRestriction } from '@/shared/entitlements';
import { panelPath } from '@/shared/navigation';
import { useIsDevEnvironmentActive } from '@/shared/config/devEnvironment';
import type { RouteAccess } from '../router/access';
import { ALL_NAV_ITEMS, type NavItem } from './navigation';

/**
 * Enlaces del menú para la persona actual. Con la prueba terminada o la suscripción cancelada sin tiempo restante solo queda
 * Plan, para que pueda restablecerlo. Es guía de experiencia: el acceso real lo decide el servidor.
 */
export const useVisibleNavItems = (isRoleAllowed: (access?: RouteAccess) => boolean): { items: NavItem[]; isRestricted: boolean } => {
  const isRestricted = useSubscriptionRestriction();
  const isDevEnvironment = useIsDevEnvironmentActive();
  const items = ALL_NAV_ITEMS.filter(
    (item) =>
      isRoleAllowed(item.access) &&
      (!isRestricted || item.path === panelPath.billing()) &&
      (!item.devOnly || isDevEnvironment),
  );
  return { items, isRestricted };
};
