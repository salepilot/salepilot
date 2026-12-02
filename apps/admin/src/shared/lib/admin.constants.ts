import { RESPONSIVE_BREAKPOINTS } from '@salepilot/ui';

/**
 * PROPUESTA (ajustable): límites comunes de las pantallas de administración. Espejo de la API (`CpReasonBody`: motivo de
 * 10 a 500 caracteres; listados de 25 por página, máximo 100). El servidor valida siempre.
 */
export const REASON_MIN_LENGTH = 10;
export const REASON_MAX_LENGTH = 500;
export const PAGE_SIZE = 25;
export const SEARCH_MAX_LENGTH = 100;
/** Pausa antes de pedir una búsqueda: no se lanza una consulta por cada letra. */
export const SEARCH_DEBOUNCE_MS = 300;
export const MAX_PAGE = 100_000;
/** Claves de las consultas (`useResource`): identifican el recurso, no son texto visible. */
export const RESOURCE = {
  accounts: 'accounts',
  active: 'active',
  draft: 'draft',
  flagKeys: 'flag-keys',
  flags: 'flags',
  banners: 'banners',
  health: 'health',
  all: 'all',
  pricing: 'pricing',
  plans: 'plans',
  ops: 'ops',
  privacy: 'privacy',
  support: 'support',
  abuse: 'abuse',
  tenantOverview: 'tenant-overview',
  promotions: 'promotions',
  impersonation: 'impersonation',
  scenarios: 'scenarios',
  sandboxTenants: 'sandbox-tenants',
  tenantOptions: 'tenant-options',
  versions: 'versions',
} as const;

/** Código con el que el servidor rechaza una edición sobre una versión vieja. */
export const VERSION_CONFLICT_CODE = 'version_conflict';
/** Contrato de error cuando la respuesta no cumple el esquema (502 propio del cliente). */
export const INVALID_RESPONSE = { status: 502, code: 'invalid_response', requestIdHeader: 'x-request-id' } as const;

/** Las tablas anchas solo caben sin scroll horizontal desde xl (el menú lateral ocupa parte del ancho desde lg); por debajo, tarjetas. */
export const TABLE_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.xl})`;
