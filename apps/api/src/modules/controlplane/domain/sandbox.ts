/** Escenarios del sandbox de una cuenta. PROPUESTA (ajustable): sin escenario = todo apagado y sin retardo. */
export interface SandboxScenarios {
  emptyState: boolean;
  forceError: boolean;
  latencyMs: number;
  quotaExceeded: boolean;
  flagOverrides: Record<string, boolean>;
}

export const SANDBOX_POLICY = { maxLatencyMs: 10_000, maxFlagOverrides: 50 } as const;

export const DEFAULT_SANDBOX_SCENARIOS: SandboxScenarios = {
  emptyState: false,
  forceError: false,
  latencyMs: 0,
  quotaExceeded: false,
  flagOverrides: {},
};
