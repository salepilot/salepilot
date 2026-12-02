/** Canal entre pestañas y eventos de actividad (identificadores, no texto visible). */
export const AUTH_CHANNEL = 'auth_sync';
export const LOGOUT_MESSAGE = 'LOGOUT';
export const ACTIVITY_MESSAGE = 'ACTIVITY';
/** Otra pestaña abrió una sesión o cambió de negocio: la cookie de renovación ya es de esa sesión. */
export const SESSION_MESSAGE = 'SESSION';
export const INACTIVITY_REASON = 'inactivity';
export const ACTIVITY_EVENTS = ['mousedown', 'keydown', 'scroll', 'touchstart'] as const;

/**
 * PROPUESTA (ajustable): ver docs/decisiones.md, «Cierre por inactividad».
 * El servidor sigue siendo la fuente de verdad: expira también el refresh token.
 */
export const INACTIVITY_LIMIT_MS = 15 * 60 * 1000;
/** Ventana de aviso previa al cierre, con cuenta regresiva. */
export const INACTIVITY_WARNING_MS = 2 * 60 * 1000;
/** Revisión del reloj; 1 s para que la cuenta regresiva sea exacta. */
export const INACTIVITY_TICK_MS = 1000;
/** Mínimo entre avisos de actividad a las otras pestañas. */
export const ACTIVITY_BROADCAST_THROTTLE_MS = 5000;
/** Los lectores de pantalla anuncian la cuenta regresiva cada tantos segundos. */
export const COUNTDOWN_ANNOUNCE_STEP_S = 30;
export const MISSING_AUTH_PROVIDER = 'useAuth requiere AuthProvider';
export const UNKNOWN_MEMBERSHIP = 'La persona no pertenece al negocio solicitado';
export const EMPTY_SWITCH_RESPONSE = 'Respuesta vacía del servidor (cambio de negocio)';
export const HANDOFF_CODE_PARAM = 'code';
export const EMPTY_HANDOFF_RESPONSE = 'Respuesta vacía del servidor (traspaso de suplantación)';
export const EMPTY_HANDOFF_PROFILE = 'Sin perfil de la persona suplantada';
export const INVALID_PROVIDER_URL = 'La URL del proveedor no es https';
