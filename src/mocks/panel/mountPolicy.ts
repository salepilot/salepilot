import { DEFAULT_SURFACE_CONFIG, resolveSurface } from '@/app/surface';

/**
 * El panel de escenarios solo se monta en el panel privado: ni la tienda pública ni la página comercial lo
 * tienen, ni siquiera en desarrollo. Los escenarios de la tienda llegan por la URL (ver `queryFlags.ts`).
 */
export const shouldMountDevPanel = (hostname: string, pathname: string): boolean =>
  resolveSurface(hostname, DEFAULT_SURFACE_CONFIG, pathname) === 'panel';
