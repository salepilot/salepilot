/** Servicios del propio API que la pantalla de estado consulta (identificadores, no texto visible). */
export const HEALTH_CHECKS = ['conversations', 'channels', 'billing', 'bot'] as const;
export type HealthCheckKey = (typeof HEALTH_CHECKS)[number];

/** Por encima de este tiempo (ms) la respuesta se marca como lenta. */
export const SLOW_THRESHOLD_MS = 1500;
