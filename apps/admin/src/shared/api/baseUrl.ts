import { env } from '@/shared/config';

/** Base absoluta de la API: `Request` exige URL absoluta fuera del navegador (pruebas) y la ruta configurada puede ser relativa. */
export const getApiBaseUrl = (): string => {
  const configured = env.VITE_API_BASE_URL;
  if (/^https?:\/\//.test(configured)) return configured.replace(/\/$/, '');
  const origin = typeof window !== 'undefined' && window.location.origin !== 'null' ? window.location.origin : 'http://localhost:3001';
  return `${origin}${configured.startsWith('/') ? '' : '/'}${configured}`.replace(/\/$/, '');
};
