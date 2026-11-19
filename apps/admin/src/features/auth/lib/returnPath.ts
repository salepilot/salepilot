import { ACCESS_PATH, BACKSLASH_CODE, DELETE_CODE, FIRST_PRINTABLE_CODE, PARSE_BASE } from '../session/session.constants';

/** Barra invertida y caracteres de control: no son parte de una ruta interna legítima. */
const hasForbiddenCharacter = (value: string): boolean =>
  Array.from(value).some((char) => {
    const code = char.charCodeAt(0);
    return code === BACKSLASH_CODE || code < FIRST_PRINTABLE_CODE || code === DELETE_CODE;
  });

/**
 * Valida el destino al que se vuelve tras entrar. Solo rutas internas absolutas: se rechazan URLs con host
 * (`//evil.com`, `https://…`), barras invertidas, caracteres de control y la propia pantalla de acceso.
 * Un destino inválido se descarta (null) y se vuelve al inicio: evita redirecciones abiertas.
 */
export const safeReturnPath = (raw: string | null | undefined): string | null => {
  if (!raw || raw.length > 512) return null;
  if (!raw.startsWith('/') || raw.startsWith('//')) return null;
  if (hasForbiddenCharacter(raw)) return null;
  let url: URL;
  try {
    url = new URL(raw, PARSE_BASE);
  } catch {
    return null;
  }
  if (url.origin !== PARSE_BASE) return null;
  if (url.pathname === ACCESS_PATH) return null;
  return `${url.pathname}${url.search}${url.hash}`;
};
