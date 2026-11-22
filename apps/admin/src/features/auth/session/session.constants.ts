/** Margen para renovar el access token antes de que venza (el token dura 600 s). */
export const TOKEN_RENEW_MARGIN_SECONDS = 60;
/** Espera mínima antes de renovar (evita ráfagas si `expiresIn` llega muy corto). */
export const TOKEN_RENEW_MIN_SECONDS = 5;
/** Reintento de renovación tras un fallo de red mientras la sesión sigue abierta. */
export const TOKEN_RENEW_RETRY_SECONDS = 20;

/**
 * PROPUESTA (ajustable): cierre por inactividad a los 10 min, con aviso en los últimos 2. Más corto que el
 * panel (15 min) porque este plano es más privilegiado. Es experiencia: el servidor impone su propia caducidad (8 h).
 */
export const INACTIVITY_LIMIT_SECONDS = 10 * 60;
export const INACTIVITY_WARNING_SECONDS = 2 * 60;

/** Eventos que cuentan como actividad (sin mover el cursor: no es intención). */
export const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
/** Mínimo entre dos lecturas de actividad, para no trabajar en cada tecla. */
export const ACTIVITY_THROTTLE_MS = 1000;
/** Mínimo entre dos señales de actividad enviadas a las otras pestañas (señal sin datos). */
export const ACTIVITY_BROADCAST_MS = 5000;

/** Intentos del código TOTP por `mfaToken`. Espejo de `CP_POLICY.mfaMaxAttempts` del servidor, que es quien lo impone. */
export const MFA_MAX_ATTEMPTS = 5;

/** Nombre del archivo local con los códigos de recuperación (Blob en memoria; nunca pasa por el servidor ni el storage). */
export const RECOVERY_CODES_FILE_NAME = 'salepilot-control-codigos-de-recuperacion.txt';
export const RECOVERY_CODES_FILE_TYPE = 'text/plain;charset=utf-8';

/** Agrupa el secreto base32 de 4 en 4 para leerlo y teclearlo sin perderse. */
export const SECRET_GROUP_SIZE = 4;

export const ACCESS_PATH = '/acceso';
export const HOME_PATH = '/';
/** Parámetro de la pantalla de acceso con la ruta interna a la que volver (se valida con `safeReturnPath`). */
export const RETURN_PARAM = 'volver';

export type SessionNotice = 'signed_out' | 'signed_out_unconfirmed' | 'inactivity' | 'revoked';

/** Origen ficticio para analizar rutas relativas con `URL` (nunca se navega a él). */
export const PARSE_BASE = 'http://control-plane.invalid';

/** Códigos de carácter: barra invertida (92), primer imprimible (32) y DEL (127). */
export const BACKSLASH_CODE = 92;
export const FIRST_PRINTABLE_CODE = 32;
export const DELETE_CODE = 127;
