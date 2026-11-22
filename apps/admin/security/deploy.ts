import { HASHED_ASSET_CACHE_CONTROL, HASHED_ASSET_PATH, securityHeaders } from './headers.ts';

/**
 * Plantillas de despliegue DERIVADAS de `securityHeaders()` (única definición). No configuran ningún hosting: son el
 * artefacto que quien despliegue copia o referencia. Ver docs/seguridad-front.md, sección 6.
 */

/** Formato `_headers` (Cloudflare Pages y Netlify). La regla de `/assets/*` sustituye `Cache-Control` para los archivos con hash. */
export const renderHeadersFile = (scriptHashes: readonly string[]): string => {
  const lines = Object.entries(securityHeaders(true, scriptHashes)).map(([name, value]) => `  ${name}: ${value}`);
  return [
    '# Generado por apps/admin/scripts/generate-deploy-headers.ts desde security/headers.ts. No editar a mano.',
    '/*',
    ...lines,
    '',
    HASHED_ASSET_PATH,
    `  ! Cache-Control`,
    `  Cache-Control: ${HASHED_ASSET_CACHE_CONTROL}`,
    '',
  ].join('\n');
};

/** Fragmento nginx (`include` dentro de `server`). `always` mantiene las cabeceras también en 4xx/5xx. */
export const renderNginxSnippet = (scriptHashes: readonly string[]): string => {
  const headers = securityHeaders(true, scriptHashes);
  const lines = Object.entries(headers).map(([name, value]) => `add_header ${name} "${value}" always;`);
  return [
    '# Generado por apps/admin/scripts/generate-deploy-headers.ts desde security/headers.ts. No editar a mano.',
    '# nginx no hereda add_header en un location que declare los suyos: repite el bloque dentro de /assets/.',
    ...lines,
    `location ${HASHED_ASSET_PATH.replace('*', '')} {`,
    ...lines.filter((line) => !line.includes('Cache-Control')).map((line) => `  ${line}`),
    `  add_header Cache-Control "${HASHED_ASSET_CACHE_CONTROL}" always;`,
    '}',
    '',
  ].join('\n');
};
