/** Canal entre pestañas y eventos de actividad (identificadores, no texto visible). */
export const AUTH_CHANNEL = 'auth_sync';
export const LOGOUT_MESSAGE = 'LOGOUT';
export const ACTIVITY_EVENTS = ['mousedown', 'keydown', 'scroll', 'touchstart'] as const;
export const MISSING_AUTH_PROVIDER = 'useAuth requiere AuthProvider';
