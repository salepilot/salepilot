/**
 * Dominios por defecto de las superficies y la forma de armar sus listas de hosts.
 * TypeScript plano, sin `import.meta`: lo leen la aplicación (`env.ts`, `surface.ts`) y `vite.config.ts`,
 * que inyecta los hosts del panel y de marketing en el script de arranque del tema (`index.html`).
 */
export const SURFACE_DOMAIN_DEFAULTS = {
  publicDomain: 'salepilot.co',
  panelSubdomain: 'app',
  localDomain: 'localhost',
} as const;

export interface SurfaceHosts {
  panelHosts: string[];
  marketingHosts: string[];
  storeHostPatterns: string[];
}

export const buildSurfaceHosts = (publicDomain: string, panelSubdomain: string, localDomain: string): SurfaceHosts => ({
  panelHosts: [`${panelSubdomain}.${publicDomain}`, `${panelSubdomain}.${localDomain}`, localDomain, '127.0.0.1'],
  marketingHosts: [publicDomain, `www.${publicDomain}`, `salepilot.${localDomain}`],
  storeHostPatterns: [`*.${publicDomain}`, `*.${localDomain}`],
});
