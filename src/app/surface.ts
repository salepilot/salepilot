import { env } from '@/shared/config/env';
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

export const DEFAULT_SURFACE_CONFIG: SurfaceConfig = {
  panelHosts: [`${PANEL}.${PUBLIC}`, `${PANEL}.${LOCAL}`, LOCAL, '127.0.0.1'],
  marketingHosts: [PUBLIC, `www.${PUBLIC}`, `salepilot.${LOCAL}`],
  storeHostPatterns: [`*.${PUBLIC}`, `*.${LOCAL}`],
};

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

  // Los documentos legales son públicos en la superficie de marketing, también en el host del panel.
  if (normalizedPath === AUTH_ROUTE.terms || normalizedPath === AUTH_ROUTE.privacy) {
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
