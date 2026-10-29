import { env } from '@/shared/config/env';

const PANEL_SUBDOMAIN = env.VITE_PANEL_SUBDOMAIN;
const PUBLIC_DOMAIN = env.VITE_PUBLIC_DOMAIN;
const LOCAL_DOMAIN = env.VITE_LOCAL_DOMAIN;

/**
 * Origen del panel: dinámico y libre de hardcoding.
 * Deriva el host del panel a partir del `window.location` actual y de la configuración
 * de dominios (`VITE_PANEL_SUBDOMAIN`, `VITE_PUBLIC_DOMAIN`, `VITE_LOCAL_DOMAIN`).
 * Si ya estamos en el panel, devuelve el origen real de la ventana; si estamos en la
 * landing o en una tienda, sustituye el host por el del panel conservando protocolo y puerto.
 */
export const panelOrigin = (): string => {
  if (typeof window === 'undefined') return `https://${PANEL_SUBDOMAIN}.${PUBLIC_DOMAIN}`;

  const { protocol, hostname, port } = window.location;
  const cleanHost = hostname.split(':')[0].toLowerCase();
  const panelHost = `${PANEL_SUBDOMAIN}.${PUBLIC_DOMAIN}`;
  const localPanelHost = `${PANEL_SUBDOMAIN}.${LOCAL_DOMAIN}`;
  const withPort = (host: string): string => `${protocol}//${host}${port ? `:${port}` : ''}`;

  const isCloudPreview = cleanHost.includes('.run.app') || cleanHost.includes('ai.studio') || cleanHost.includes('github.dev');
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(cleanHost);

  // Ya estamos en el panel (host configurado o local): el origen de la ventana es la verdad.
  if (cleanHost === LOCAL_DOMAIN || cleanHost === panelHost || cleanHost === localPanelHost) {
    return window.location.origin;
  }

  if (isCloudPreview || isIp) {
    return window.location.origin;
  }

  // Landing pública: salepilot.co y www.salepilot.co viven en el host del panel.
  if (cleanHost === PUBLIC_DOMAIN || cleanHost === `www.${PUBLIC_DOMAIN}`) {
    return withPort(panelHost);
  }

  // En local la landing usa `<marca>.<dominio local>` y el panel vive en `<panel>.<dominio local>`.
  if (cleanHost.endsWith(`.${LOCAL_DOMAIN}`)) {
    return withPort(localPanelHost);
  }

  const parts = cleanHost.split('.');
  if (parts.length >= 3) {
    parts[0] = PANEL_SUBDOMAIN;
    return withPort(parts.join('.'));
  }

  return withPort(`${PANEL_SUBDOMAIN}.${cleanHost}`);
};
