export interface SurfaceConfig {
  panelHosts: string[];
  marketingHosts: string[];
  storeHostPatterns: string[];
}

export const DEFAULT_SURFACE_CONFIG: SurfaceConfig = {
  panelHosts: ['app.salepilot.co', 'app.localhost', 'localhost', '127.0.0.1'],
  marketingHosts: ['salepilot.co', 'www.salepilot.co', 'salepilot.localhost'],
  storeHostPatterns: ['*.salepilot.co', '*.localhost'],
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

  if (
    (cleanHost === 'localhost' || cleanHost === '127.0.0.1') &&
    pathname.replace(/\/+$/, '') === '/landing'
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
