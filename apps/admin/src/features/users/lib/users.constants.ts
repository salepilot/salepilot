import { RESPONSIVE_BREAKPOINTS } from '@salepilot/ui';

/** PROPUESTA (ajustable): espejo de `CP_USERS_POLICY` de la API (25 por página, máximo 100). El servidor valida siempre. */
export const USER_STATUSES = ['active', 'invited', 'suspended'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const TENANT_ROLES = ['owner', 'admin', 'agent', 'viewer'] as const;
export type TenantRole = (typeof TENANT_ROLES)[number];
/** Roles que, además de `user:role_change`, exigen `user:role_grant_admin` (solo SUPER_ADMIN). */
export const GRANT_ROLES: readonly TenantRole[] = ['owner', 'admin'];

export const PAGE_SIZE = 25;
export const SEARCH_MAX_LENGTH = 100;
export const SEARCH_DEBOUNCE_MS = 300;
export const MAX_PAGE = 100_000;
export const TENANT_ID_MAX_LENGTH = 64;
/** Memberships visibles en la fila antes de resumir con «+N». */
export const MEMBERSHIPS_VISIBLE = 3;
export const SKELETON_ROWS = 8;

export const PARAM = { q: 'q', status: 'status', tenantId: 'tenant', page: 'page' } as const;

/** Código de la API: el negocio debe conservar al menos un propietario (409). */
export const LAST_OWNER_CODE = 'last_owner';
export const NO_CONFLICT_CODE = 'no_conflict';

export const INVALID_RESPONSE = { status: 502, code: 'invalid_response', requestIdHeader: 'x-request-id' } as const;

/** La tabla de 5 columnas cabe sin scroll desde xl; por debajo, tarjetas `entity`. */
export const TABLE_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.xl})`;
