/**
 * PROPUESTA (ajustable): límites de edición de banderas. Espejo de `FLAG_POLICY` de la API y de `cpFlagSet` del contrato.
 * El servidor valida siempre: esto solo evita una petición que se sabe inválida.
 */
export const OVERRIDES_MAX = 200;
export const SCOPE_ID_MAX_LENGTH = 64;
export const SCOPE_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
export const SCOPE_KINDS = ['tenant', 'segment'] as const;
export type ScopeKind = (typeof SCOPE_KINDS)[number];

/** Código de la API cuando la versión editada ya no es la vigente (409). */
export const VERSION_CONFLICT_CODE = 'version_conflict';

/** Contrato de error cuando la respuesta no cumple el esquema (502 propio del cliente). */
export const INVALID_RESPONSE = { status: 502, code: 'invalid_response', requestIdHeader: 'x-request-id' } as const;

export const FLAGS_QUERY_KEY = 'flags';
export const SKELETON_CARDS = 6;
