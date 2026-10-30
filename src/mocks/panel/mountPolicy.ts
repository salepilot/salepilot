import { DEFAULT_SURFACE_CONFIG, resolveSurface } from '@/app/surface';

/**
 * El panel de escenarios no se monta en la tienda pública, ni siquiera en desarrollo. Sus escenarios llegan
 * por la URL (ver `queryFlags.ts`). La página comercial comparte host con el panel en local, así que sigue
 * montado allí (con el disparador oculto) para no perderlo al navegar dentro de la misma carga.
 */
export const shouldMountDevPanel = (hostname: string, pathname: string): boolean =>
  resolveSurface(hostname, DEFAULT_SURFACE_CONFIG, pathname) !== 'store';
