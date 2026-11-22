import { RESPONSIVE_BREAKPOINTS } from '@salepilot/ui';

/** Motivo del restablecimiento del segundo factor: de 10 a 500 caracteres (`CpReasonBody`; el servidor valida siempre). */
export const REASON_MIN_LENGTH = 10;
export const REASON_MAX_LENGTH = 500;

/**
 * PROPUESTA (ajustable): ventana de alta tras un reset, 24 h. Espejo de `CP_MFA_ENROLL_WINDOW_HOURS` del servidor, que es
 * quien la impone; aquí solo se usa en los textos.
 */
export const MFA_ENROLL_WINDOW_HOURS = 24;

/** Código de la API: el reset dejaría el Control Plane sin ningún SUPER_ADMIN activo con TOTP (409). */
export const LAST_SUPER_ADMIN_CODE = 'last_super_admin';

/** La tabla de 5 columnas cabe sin scroll desde `lg`; por debajo, tarjetas. Una sola vista montada. */
export const ACCOUNTS_TABLE_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.lg})`;

/** Filas del esqueleto de la primera carga. */
export const ACCOUNTS_SKELETON_ROWS = 6;

/** Contrato de error cuando la respuesta no cumple el esquema (502 propio del cliente). */
export const INVALID_RESPONSE = { status: 502, code: 'invalid_response', requestIdHeader: 'x-request-id' } as const;
