/** Límites de los escenarios de prueba. PROPUESTA (ajustable); el contrato fija el máximo de latencia en 10 000 ms. */
export const SANDBOX_POLICY = { maxLatencyMs: 10_000 } as const;

export interface SandboxScenarios {
  emptyState: boolean;
  forceError: boolean;
  /** Respuesta de error forzada en las llamadas suplantadas al negocio de pruebas: sesión vencida, sin permiso o límite. */
  forcedStatus: 401 | 403 | 429 | null;
  latencyMs: number;
  quotaExceeded: boolean;
  flagOverrides: Record<string, boolean>;
}

export const DEFAULT_SCENARIOS: SandboxScenarios = {
  emptyState: false,
  forceError: false,
  forcedStatus: null,
  latencyMs: 0,
  quotaExceeded: false,
  flagOverrides: {},
};

export const FORCED_STATUSES: ReadonlyArray<401 | 403 | 429> = [401, 403, 429];

/** Estados de suscripción que el Control Plane puede forzar en un negocio de pruebas. */
export const SANDBOX_STATES = ['trial', 'trial_expired', 'active', 'past_due', 'canceled'] as const;
export type SandboxState = (typeof SANDBOX_STATES)[number];

export type SandboxEnvironment = 'production' | 'staging' | 'sandbox';
