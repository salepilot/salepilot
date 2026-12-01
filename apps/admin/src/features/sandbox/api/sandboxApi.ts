import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';

export const HEALTH_STATUSES = ['ok', 'degraded', 'down'] as const;
export type HealthStatus = (typeof HEALTH_STATUSES)[number];

const healthSchema = z.object({
  status: z.enum(HEALTH_STATUSES),
  environment: z.enum(['production', 'staging', 'sandbox']),
  checks: z.array(z.object({ name: z.string(), status: z.enum(HEALTH_STATUSES), latencyMs: z.number().int().nonnegative() })),
});
export type SandboxHealth = z.infer<typeof healthSchema>;

export const MAX_LATENCY_MS = 10_000;

export const scenariosSchema = z.object({
  emptyState: z.boolean(),
  forceError: z.boolean(),
  latencyMs: z.number().int().min(0).max(MAX_LATENCY_MS),
  quotaExceeded: z.boolean(),
  flagOverrides: z.record(z.string(), z.boolean()),
});
export type Scenarios = z.infer<typeof scenariosSchema>;

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);

export const fetchHealth = async (signal: AbortSignal): Promise<SandboxHealth> => {
  const { data, response } = await cpClient.GET('/cp/sandbox/health', { signal });
  const parsed = healthSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const fetchScenarios = async (signal: AbortSignal): Promise<Scenarios> => {
  const { data, response } = await cpClient.GET('/cp/sandbox/scenarios', { signal });
  const parsed = scenariosSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const saveScenarios = async (scenarios: Scenarios): Promise<Scenarios> => {
  const { data, response } = await cpClient.PUT('/cp/sandbox/scenarios', { body: scenarios });
  const parsed = scenariosSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
