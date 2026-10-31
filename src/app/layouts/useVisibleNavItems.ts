import { useTrial } from '@/shared/entitlements';
import { panelPath } from '@/shared/navigation';
import { useIsDevEnvironmentActive } from '@/shared/config/devEnvironment';
import { ALL_NAV_ITEMS, type NavItem } from './navigation';

/**
 * Enlaces del menú para la persona actual. Con la prueba terminada o la suscripción cancelada sin tiempo restante solo queda
 * Plan, para que pueda restablecerlo. Es guía de experiencia: el acceso real lo decide el servidor.
 */
export const useVisibleNavItems = (isRoleAllowed: (roles?: string[]) => boolean): { items: NavItem[]; isRestricted: boolean } => {
  const { status, periodDaysRemaining } = useTrial();
  const isDevEnvironment = useIsDevEnvironmentActive();
  // Cancelada con periodo pagado vigente sigue como activa; solo restringe cuando ese tiempo se acaba.
  const isRestricted = status === 'trial_expired' || (status === 'canceled' && periodDaysRemaining <= 0);
  const items = ALL_NAV_ITEMS.filter(
    (item) =>
      isRoleAllowed(item.roles) &&
      (!isRestricted || item.path === panelPath.billing()) &&
      (!item.devOnly || isDevEnvironment),
  );
  return { items, isRestricted };
};
