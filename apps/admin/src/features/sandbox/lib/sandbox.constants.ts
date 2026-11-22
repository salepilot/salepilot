/** PROPUESTA (ajustable): espejo de `SANDBOX_POLICY` de la API y del contrato (`CpSandboxScenarios`). El servidor valida siempre. */
export const LATENCY_MAX_MS = 10_000;
export const FLAG_OVERRIDES_MAX = 50;
export const FLAG_KEY_PATTERN = /^[a-z][a-z0-9_.-]{1,63}$/;
export const HEALTH_STATUSES = ['ok', 'degraded', 'down'] as const;
export const ENVIRONMENTS = ['production', 'staging', 'sandbox'] as const;
export const INVALID_RESPONSE = { status: 502, code: 'invalid_response', requestIdHeader: 'x-request-id' } as const;
export const HEALTH_QUERY_KEY = 'sandbox-health';
export const SCENARIOS_QUERY_KEY = 'sandbox-scenarios';
/** Un nombre de componente desconocido para el catálogo se muestra tal cual. */
export const KNOWN_CHECKS = ['api', 'database'] as const;
