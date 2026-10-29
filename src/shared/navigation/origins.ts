/* eslint-disable i18next/no-literal-string */
/**
 * Origen del panel: dinámico y libre de hardcoding.
 * Deriva el dominio raíz a partir del hostname actual de la ventana.
 * Si hay subdominios (ej. tienda.dominio.com), reemplaza el subdominio por 'app'.
 * Si es localhost, IP o entorno cloud preview (ej. *.run.app), utiliza window.location.origin.
 */
export const panelOrigin = (): string => {
  if (typeof window === 'undefined') return 'http://localhost:3000';
  const { protocol, hostname, port } = window.location;
  const cleanHost = hostname.split(':')[0].toLowerCase();

  const isCloudPreview = cleanHost.includes('.run.app') || cleanHost.includes('ai.studio') || cleanHost.includes('github.dev');
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(cleanHost);

  if (cleanHost === 'localhost' || cleanHost === '127.0.0.1' || isCloudPreview || isIp) {
    return window.location.origin;
  }

  const parts = cleanHost.split('.');
  if (parts.length >= 3) {
    parts[0] = 'app';
    const newHost = parts.join('.');
    return `${protocol}//${newHost}${port ? `:${port}` : ''}`;
  }

  return `${protocol}//app.${cleanHost}${port ? `:${port}` : ''}`;
};
