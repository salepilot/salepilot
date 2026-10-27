export interface SurfaceConfig {
  panelHosts: string[];
  storeHostPatterns: string[];
}

export const DEFAULT_SURFACE_CONFIG: SurfaceConfig = {
  panelHosts: ['app.salepilot.co', 'app.localhost', 'localhost', '127.0.0.1'],
  storeHostPatterns: ['*.salepilot.co', '*.localhost'],
};

/**
 * Pure function to resolve surface type ('panel' vs 'store') based on current hostname and rules.
 * A host that matches no rule always opens PANEL (never store).
 */
export function resolveSurface(
  hostname: string,
  config: SurfaceConfig = DEFAULT_SURFACE_CONFIG
): 'panel' | 'store' {
  if (!hostname) return 'panel';

  const cleanHost = hostname.split(':')[0].trim().toLowerCase();

  // 1. Check exact panel hosts match
  if (config.panelHosts.some((h) => h.trim().toLowerCase() === cleanHost)) {
    return 'panel';
  }

  // 2. Check store host patterns (wildcards like *.localhost or *.salepilot.co)
  for (const pattern of config.storeHostPatterns) {
    const cleanPattern = pattern.trim().toLowerCase();
    if (cleanPattern.startsWith('*.')) {
      const suffix = cleanPattern.slice(1); // e.g. '.localhost'
      // Host must end with suffix AND be strictly longer than suffix (has subdomain prefix)
      if (cleanHost.endsWith(suffix) && cleanHost.length > suffix.length) {
        return 'store';
      }
    } else if (cleanPattern === cleanHost) {
      return 'store';
    }
  }

  // 3. Fallback: Unrecognized host opens PANEL
  return 'panel';
}
