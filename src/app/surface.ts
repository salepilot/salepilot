import { env } from '@/shared/config/env';
import { buildSurfaceHosts } from '@/shared/config/surface.defaults';
import { AUTH_ROUTE } from '@/shared/navigation';

export interface MaintenanceWindow {
  /** El servicio está en mantenimiento ahora: se muestra la página completa. */
  active?: boolean;
  /** Hay una ventana programada y toca avisarla en la barra superior. */
  notice?: boolean;
  startsAt?: string;
  endsAt?: string;
  /** Texto que decide el servidor; si falta, se usa el genérico del catálogo. */
  message?: string;
  /** Página de estado externa. */
  statusUrl?: string;
}

export interface SurfaceConfig {
  panelHosts: string[];
  marketingHosts: string[];
  storeHostPatterns: string[];
  maintenance?: MaintenanceWindow;
}

const PUBLIC = env.VITE_PUBLIC_DOMAIN;
const PANEL = env.VITE_PANEL_SUBDOMAIN;
const LOCAL = env.VITE_LOCAL_DOMAIN;

export const DEFAULT_SURFACE_CONFIG: SurfaceConfig = buildSurfaceHosts(PUBLIC, PANEL, LOCAL);

/**
 * A host matching no rule always opens PANEL (never marketing or store).
 */
export function resolveSurface(
  hostname: string,
  config: SurfaceConfig = DEFAULT_SURFACE_CONFIG,
  pathname = '/'
): 'panel' | 'marketing' | 'store' {
  if (!hostname) return 'panel';

  const cleanHost = hostname.split(':')[0].trim().toLowerCase();
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';

  // Los documentos legales de la APP (términos y privacidad del SaaS) son públicos en la superficie de
  // marketing, también en el host del panel. Nunca en el host de una tienda: ahí `/terminos` no es el
  // contrato de SalePilot, y los textos de la tienda viven en `/politicas/:key` (ver docs/legal/README.md).
  // El panel y marketing van antes que el comodín de tiendas (`app.salepilot.co` también encaja con `*.`).
  const isStoreHost =
    !config.panelHosts.some((h) => h.trim().toLowerCase() === cleanHost) &&
    !config.marketingHosts.some((h) => h.trim().toLowerCase() === cleanHost) &&
    config.storeHostPatterns.some((pattern) => {
      const cleanPattern = pattern.trim().toLowerCase();
      if (cleanPattern.startsWith('*.')) {
        const suffix = cleanPattern.slice(1);
        return cleanHost.endsWith(suffix) && cleanHost.length > suffix.length;
      }
      return cleanPattern === cleanHost;
    });
  if (
    !isStoreHost &&
    (normalizedPath === AUTH_ROUTE.terms || normalizedPath === AUTH_ROUTE.privacy || normalizedPath === AUTH_ROUTE.legal)
  ) {
    return 'marketing';
  }

  if (
    (cleanHost === LOCAL || cleanHost === '127.0.0.1') &&
    normalizedPath === '/landing'
  ) {
    return 'marketing';
  }

  if (config.panelHosts.some((h) => h.trim().toLowerCase() === cleanHost)) {
    return 'panel';
  }

  if (config.marketingHosts.some((h) => h.trim().toLowerCase() === cleanHost)) {
    return 'marketing';
  }

  for (const pattern of config.storeHostPatterns) {
    const cleanPattern = pattern.trim().toLowerCase();
    if (cleanPattern.startsWith('*.')) {
      const suffix = cleanPattern.slice(1);
      if (cleanHost.endsWith(suffix) && cleanHost.length > suffix.length) {
        return 'store';
      }
    } else if (cleanPattern === cleanHost) {
      return 'store';
    }
  }

  return 'panel';
}
