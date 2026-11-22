import { z } from 'zod';
import { ENVIRONMENTS, HEALTH_STATUSES, LATENCY_MAX_MS } from '../lib/sandbox.constants';

export const healthSchema = z.object({
  status: z.enum(HEALTH_STATUSES),
  environment: z.enum(ENVIRONMENTS),
  checks: z.array(z.object({ name: z.string(), status: z.enum(HEALTH_STATUSES), latencyMs: z.number().int().nonnegative() })),
});
export type SandboxHealth = z.infer<typeof healthSchema>;

export const scenariosSchema = z.object({
  emptyState: z.boolean(),
  forceError: z.boolean(),
  latencyMs: z.number().int().min(0).max(LATENCY_MAX_MS),
  quotaExceeded: z.boolean(),
  flagOverrides: z.record(z.string(), z.boolean()),
});
export type SandboxScenarios = z.infer<typeof scenariosSchema>;
