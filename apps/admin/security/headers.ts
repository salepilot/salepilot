/**
 * Cabeceras de seguridad del host admin (admin.salepilot.co). Única definición: la usan el servidor de Vite
 * (dev y preview), la prueba y docs/seguridad-front.md. En producción el servidor web o el CDN deben enviar
 * EXACTAMENTE estas cabeceras: `frame-ancestors` solo vale como cabecera, no en un `<meta>`.
 */

/** Directivas de la CSP de producción. `scriptHashes` son los `sha256-…` de los scripts en línea del HTML (el arranque del tema). */
export const buildProductionCsp = (scriptHashes: readonly string[] = []): string =>
  [
    "default-src 'self'",
    `script-src 'self'${scriptHashes.map((hash) => ` '${hash}'`).join('')}`,
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "require-trusted-types-for 'script'",
  ].join('; ');

/** En desarrollo Vite inyecta estilos y abre un WebSocket (HMR); MSW usa un Service Worker. Nunca se usa fuera de `npm run dev:admin`. */
export const DEVELOPMENT_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self' ws: wss:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

/** Cabeceras que no dependen del entorno: sin marcos, sin referrer, sin indexación y sin adivinar tipos. */
export const BASE_SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

export const securityHeaders = (production: boolean, scriptHashes: readonly string[] = []): Record<string, string> => ({
  ...BASE_SECURITY_HEADERS,
  'Content-Security-Policy': production ? buildProductionCsp(scriptHashes) : DEVELOPMENT_CSP,
});
