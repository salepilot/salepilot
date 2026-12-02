import type { RateLimitRule } from '../shared/rateLimit/rateLimiter.js';

/**
 * Techo global por IP para las rutas públicas (`/store/*` y `/public/*`), además de los límites propios de cada acción.
 * PROPUESTA (ajustable): 600 por minuto; una página de la tienda hace pocas decenas de llamadas y una red compartida
 * (colegio, oficina) cabe holgada. Los webhooks de pasarelas y canales no pasan por aquí: tienen el suyo.
 */
export const PUBLIC_ROUTES_RATE_LIMIT: RateLimitRule = { scope: 'public-routes', limit: 600, windowSeconds: 60 };

const PUBLIC_PREFIXES = ['/api/v1/store/', '/api/v1/public/'] as const;

export const isPublicRoute = (url: string): boolean => PUBLIC_PREFIXES.some((prefix) => url.startsWith(prefix));
