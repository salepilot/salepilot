import { RESPONSIVE_BREAKPOINTS } from '@salepilot/ui';

/**
 * PROPUESTA (ajustable): límites del listado de negocios. Espejo de `CP_TENANTS_POLICY` de la API (25 por página,
 * máximo 100; motivo de 10 a 500 caracteres). El servidor valida siempre: esto solo evita una petición que se sabe inválida.
 */
export const TENANT_STATUSES = ['active', 'trial', 'suspended'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

export const TENANT_SORT_FIELDS = ['name', 'createdAt', 'usersCount', 'status'] as const;
export type TenantSortField = (typeof TENANT_SORT_FIELDS)[number];
export type SortDirection = 'asc' | 'desc';

/** Orden por defecto del servidor: los negocios más nuevos primero. */
export const DEFAULT_SORT: { sort: TenantSortField; dir: SortDirection } = { sort: 'createdAt', dir: 'desc' };

/** Opciones del selector de orden (visible mientras no hay tabla): los mismos campos y direcciones que las cabeceras. */
export const SORT_OPTIONS = [
  { sort: 'createdAt', dir: 'desc', labelKey: 'tenants.sortOptions.createdAtDesc' },
  { sort: 'createdAt', dir: 'asc', labelKey: 'tenants.sortOptions.createdAtAsc' },
  { sort: 'name', dir: 'asc', labelKey: 'tenants.sortOptions.nameAsc' },
  { sort: 'name', dir: 'desc', labelKey: 'tenants.sortOptions.nameDesc' },
  { sort: 'usersCount', dir: 'desc', labelKey: 'tenants.sortOptions.usersDesc' },
  { sort: 'usersCount', dir: 'asc', labelKey: 'tenants.sortOptions.usersAsc' },
  { sort: 'status', dir: 'asc', labelKey: 'tenants.sortOptions.statusAsc' },
  { sort: 'status', dir: 'desc', labelKey: 'tenants.sortOptions.statusDesc' },
] as const;

export const PAGE_SIZE = 25;
export const SEARCH_MAX_LENGTH = 100;
/** Pausa antes de pedir una búsqueda: no se lanza una consulta por cada letra (CLAUDE.md: 300 ms). */
export const SEARCH_DEBOUNCE_MS = 300;
export const MAX_PAGE = 100_000;

export const REASON_MIN_LENGTH = 10;
export const REASON_MAX_LENGTH = 500;

/** Parámetros de la URL del listado: lo compartible vive aquí (búsqueda, estado, orden y página). */
export const PARAM = { q: 'q', status: 'status', sort: 'sort', dir: 'dir', page: 'page' } as const;

/**
 * La tabla de 7 columnas solo cabe sin scroll horizontal desde xl (el menú lateral ocupa parte del ancho desde lg);
 * por debajo, tarjetas `entity`. Una sola vista montada.
 */
export const TABLE_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.xl})`;

/** Filas del esqueleto de la primera carga (alto final de la lista). */
export const SKELETON_ROWS = 8;

/** Contrato de error cuando la respuesta no cumple el esquema (502 propio del cliente). */
export const INVALID_RESPONSE = { status: 502, code: 'invalid_response', requestIdHeader: 'x-request-id' } as const;

/** Código de la API cuando el estado del negocio cambió mientras se revisaba (409). */
export const TENANT_STATE_CONFLICT_CODE = 'tenant_state_conflict';

/** Revalidar al volver a la pestaña solo si pasó al menos este tiempo desde la última carga (sin polling). */
export const REVALIDATE_AFTER_MS = 60_000;
