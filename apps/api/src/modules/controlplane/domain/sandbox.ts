/** Límites de los escenarios de prueba. PROPUESTA (ajustable); el contrato fija el máximo de latencia en 10 000 ms. */
export const SANDBOX_POLICY = { maxLatencyMs: 10_000 } as const;

export interface SandboxScenarios {
  emptyState: boolean;
  forceError: boolean;
  latencyMs: number;
  quotaExceeded: boolean;
  flagOverrides: Record<string, boolean>;
}

export const DEFAULT_SCENARIOS: SandboxScenarios = {
  emptyState: false,
  forceError: false,
  latencyMs: 0,
  quotaExceeded: false,
  flagOverrides: {},
};

export type SandboxEnvironment = 'production' | 'staging' | 'sandbox';
