import { AUTH_ROUTE, PANEL_ROUTE, STORE_ROUTE, panelPath } from '@/shared/navigation';

/**
 * Rutas del panel y de la tienda para el router. Los patrones viven en `shared/navigation`
 * (única fuente) para que las features construyan enlaces con `panelPath`, `authPath` y `storePath`
 * sin importar de `app`. Este archivo solo contiene identificadores de ruta (no texto visible).
 */
export const AUTH_PATHS = AUTH_ROUTE;
export const PANEL_PATHS = PANEL_ROUTE;
export const STORE_PATHS = STORE_ROUTE;

/** Rutas antiguas que siguen funcionando como redirección. */
export const LEGACY_REDIRECTS = [
  { from: 'leads', to: panelPath.contacts() },
  { from: 'bots', to: panelPath.bot() },
  { from: 'settings', to: panelPath.channels() },
  { from: 'subscription', to: panelPath.billing() },
  { from: 'checkout/result', to: panelPath.billingCheckoutResult() },
] as const;
