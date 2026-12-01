/**
 * Cabeceras de seguridad del alojamiento del front (única fuente). La CSP por `<meta>` no admite `frame-ancestors`
 * ni los informes, así que la política completa va como cabecera HTTP: `vite.config.ts` la escribe en `dist/_headers`
 * al construir y `docs/decisiones.md` («Cabeceras y CSP del alojamiento») explica cómo aplicarla en otro host.
 *
 * Sin scripts en línea: los dos arranques (Trusted Types y tema) son archivos de `public/boot/`.
 */

export interface CspOptions {
  /** `vite dev`: el cliente de recarga en caliente inyecta un script en línea; solo se admite en desarrollo. */
  development?: boolean;
  /** Versión para `<meta http-equiv>`: el navegador ignora `frame-ancestors` ahí, así que se omite. */
  meta?: boolean;
  /** Compilación con servidor simulado (MSW): su worker y las fotos de ejemplo de Pexels. Nunca en producción. */
  mocking?: boolean;
}

/** Quién puede incrustar el front: él mismo y el panel (el editor de apariencia muestra la tienda en un iframe). */
const FRAME_ANCESTORS = ["'self'", 'https://app.salepilot.co'] as const;

export const buildContentSecurityPolicy = ({ development = false, meta = false, mocking = false }: CspOptions = {}): string => {
  const directives: Array<[string, readonly string[]]> = [
    ['default-src', ["'self'"]],
    ['script-src', ["'self'", ...(development ? ["'unsafe-inline'"] : []), 'https://challenges.cloudflare.com']],
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['img-src', ["'self'", 'data:', 'blob:', 'https://placehold.co', ...(mocking ? ['https://images.pexels.com'] : [])]],
    ...(mocking ? ([['worker-src', ["'self'", 'blob:']]] as Array<[string, readonly string[]]>) : []),
    ['media-src', ["'self'", 'https://api.salepilot.ai']],
    ['connect-src', ["'self'", 'https://challenges.cloudflare.com']],
    [
      'frame-src',
      ["'self'", ...(development ? ['http://*.localhost:*', 'https://*.localhost:*'] : []), 'https://*.salepilot.co', 'https://challenges.cloudflare.com'],
    ],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['require-trusted-types-for', ["'script'"]],
    ['trusted-types', ['SafeHtml', 'salepilot-safe-html', 'salepilot-captcha', 'default', "'allow-duplicates'"]],
    ...(meta ? [] : ([['frame-ancestors', FRAME_ANCESTORS], ['upgrade-insecure-requests', []]] as Array<[string, readonly string[]]>)),
  ];
  return `${directives.map(([name, values]) => [name, ...values].join(' ')).join('; ')};`;
};

/** Cabeceras que acompañan a cualquier respuesta del front. */
export const securityHeaders = (options: CspOptions = {}): Readonly<Record<string, string>> => ({
  'Content-Security-Policy': buildContentSecurityPolicy(options),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
});

/**
 * Archivo `_headers` (Cloudflare Pages y Netlify). Los recursos con huella en el nombre (`/assets/*`) se guardan un
 * año; el HTML y `/boot/` conservan el valor por defecto del host, que revalida, para que un despliegue llegue de
 * inmediato (no se fija `Cache-Control` en `/*`: se sumaría al de `/assets/*` en vez de sustituirlo).
 */
export const renderHeadersFile = (options: CspOptions = {}): string => {
  const block = (path: string, headers: Readonly<Record<string, string>>): string =>
    [path, ...Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`)].join('\n');
  return `${[
    block('/*', securityHeaders(options)),
    block('/assets/*', { 'Cache-Control': 'public, max-age=31536000, immutable' }),
  ].join('\n\n')}\n`;
};
