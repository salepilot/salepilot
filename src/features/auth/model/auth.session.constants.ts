/** Canal entre pestañas y eventos de actividad (identificadores, no texto visible). */
export const AUTH_CHANNEL = 'auth_sync';
export const LOGOUT_MESSAGE = 'LOGOUT';
export const ACTIVITY_EVENTS = ['mousedown', 'keydown', 'scroll', 'touchstart'] as const;
export const MISSING_AUTH_PROVIDER = 'useAuth requiere AuthProvider';
export const UNKNOWN_MEMBERSHIP = 'La persona no pertenece al negocio solicitado';
export const EMPTY_SWITCH_RESPONSE = 'Respuesta vacía del servidor (cambio de negocio)';
export const INVALID_PROVIDER_URL = 'La URL del proveedor no es https';
