import { RESPONSIVE_BREAKPOINTS } from '@salepilot/ui';

/** PROPUESTA (ajustable): 50 registros por carga (el valor por defecto del contrato; máximo 100). */
export const PAGE_LIMIT = 50;
export const FIELD_MAX_LENGTH = 64;
export const FILTER_DEBOUNCE_MS = 300;
export const INVALID_RESPONSE = { status: 502, code: 'invalid_response', requestIdHeader: 'x-request-id' } as const;
export const SKELETON_ROWS = 8;

/** Parámetros de la URL: lo compartible vive aquí. */
export const PARAM = { action: 'action', resourceType: 'resource', tenantId: 'tenant', actorId: 'actor', from: 'from', to: 'to' } as const;

/** Zona de los días de los filtros: los registros se leen en hora de Bogotá (UTC-5, sin horario de verano). */
export const BOGOTA_OFFSET = '-05:00';

/** La tabla de 6 columnas cabe sin scroll desde xl; por debajo, tarjetas. Una sola vista montada. */
export const TABLE_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.xl})`;
