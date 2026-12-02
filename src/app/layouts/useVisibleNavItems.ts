import { useSubscriptionRestriction } from '@/shared/entitlements';
import { panelPath } from '@/shared/navigation';
import { useSellsServices } from '@/shared/commerce';
import { ALL_NAV_ITEMS, type NavItem } from './navigation';

/** Rutas del menú que siguen abiertas con el plan vencido. */
export const RESTRICTED_ALLOWED_PATHS: readonly string[] = [panelPath.billing(), panelPath.orders()];

/**
 * Enlaces del menú para la persona actual. Con la prueba terminada o la suscripción cancelada sin tiempo restante quedan solo Plan, para
 * restablecerlo, y Pedidos, para cancelar y reembolsar (retracto del consumidor, Ley 1480: no se condiciona al plan). Es guía de
 * experiencia: el acceso real lo decide el servidor.
 */
export const useVisibleNavItems = (isRoleAllowed: (roles?: string[]) => boolean): { items: NavItem[]; isRestricted: boolean } => {
  const isRestricted = useSubscriptionRestriction();
  const sellsServices = useSellsServices();
  const items = ALL_NAV_ITEMS.filter(
    (item) =>
      isRoleAllowed(item.roles) &&
      // La agenda solo existe para negocios que venden servicios; hasta saberlo no se ofrece.
      (item.path !== panelPath.bookings() || sellsServices === true) &&
      (!isRestricted || RESTRICTED_ALLOWED_PATHS.includes(item.path)),
  );
  return { items, isRestricted };
};
