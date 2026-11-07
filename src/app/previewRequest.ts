import { readAppearancePreviewRequest } from '@/shared/storefront-theme';
import { DEFAULT_SURFACE_CONFIG } from './surface';

export interface TrustedPreviewRequest {
  panelOrigin: string;
}

/**
 * La vista previa solo se acepta dentro de un iframe del panel. Se valida el origen del panel con la misma
 * lista de hosts de la superficie; una visita directa a la URL nunca monta la tienda de vista previa.
 */
export const readTrustedPreviewRequest = (): TrustedPreviewRequest | null => {
  const preview = readAppearancePreviewRequest(window.location.search);
  if (!preview || window.parent === window) return null;

  const { protocol, port } = window.location;
  const portSuffix = port ? `:${port}` : '';
  const allowed = new Set(DEFAULT_SURFACE_CONFIG.panelHosts.map((host) => `${protocol}//${host}${portSuffix}`));
  return allowed.has(preview.panelOrigin) ? preview : null;
};
