import { env } from '@/shared/config/env';

/**
 * Origen del panel: única fuente. Quien necesite un enlace absoluto al panel lo construye aquí, nunca con
 * un host escrito a mano. Los dominios salen de la configuración de entorno (VITE_PUBLIC_DOMAIN,
 * VITE_PANEL_SUBDOMAIN, VITE_LOCAL_DOMAIN) y el puerto y el protocolo, de la ubicación actual.
 * La dirección pública de una tienda no se construye en el front: la entrega el servidor (`publicUrl`).
 */
const PRODUCTION_DOMAIN = env.VITE_PUBLIC_DOMAIN;
const PANEL_SUBDOMAIN = env.VITE_PANEL_SUBDOMAIN;
const LOCAL_DOMAIN = env.VITE_LOCAL_DOMAIN;

const isLocalHost = (hostname: string): boolean =>
  hostname === LOCAL_DOMAIN || hostname === '127.0.0.1' || hostname.endsWith(`.${LOCAL_DOMAIN}`);

const originFor = (subdomain: string): string => {
  const { hostname, port, protocol } = window.location;
  if (!isLocalHost(hostname.toLowerCase())) return `https://${subdomain}.${PRODUCTION_DOMAIN}`;
  return `${protocol}//${subdomain}.${LOCAL_DOMAIN}${port ? `:${port}` : ''}`;
};

export const panelOrigin = (): string => originFor(PANEL_SUBDOMAIN);
