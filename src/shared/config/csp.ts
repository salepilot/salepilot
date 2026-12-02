/**
 * Pieza de la CSP que depende del despliegue: el origen donde se sirven las imágenes del catálogo (CDN o dominio propio del bucket).
 * TypeScript plano, sin `import.meta`: lo lee `vite.config.ts` al construir `index.html`.
 */

/** Origen `https://host` válido, o `null` si el valor no sirve (vacío, sin https o con ruta): nunca se amplía la CSP por error. */
export const parseMediaOrigin = (value: string | undefined): string | null => {
  if (value === undefined || value.trim() === '') return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && url.username === '' && url.password === '' ? url.origin : null;
  } catch {
    return null;
  }
};

/** Suma el origen de medios a `img-src` y `media-src`; sin origen válido deja la política como está. */
export const withMediaOrigin = (policy: string, origin: string | null): string => {
  if (origin === null) return policy;
  return policy.replace(/(img-src|media-src) ([^;]*)/g, (_all, directive: string, sources: string) => `${directive} ${sources} ${origin}`);
};
