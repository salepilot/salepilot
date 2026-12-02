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
  forcedStatus: z.union([z.literal(401), z.literal(403), z.literal(429), z.null()]),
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

export const SANDBOX_STATES = ['trial', 'trial_expired', 'active', 'past_due', 'canceled'] as const;
export type SandboxState = (typeof SANDBOX_STATES)[number];
export const FORCED_STATUSES = [401, 403, 429] as const;

const sandboxTenantSchema = z.object({ tenantId: z.string().min(1), name: z.string(), sandbox: z.boolean(), state: z.enum(SANDBOX_STATES) });
export type SandboxTenant = z.infer<typeof sandboxTenantSchema>;

const parseTenant = (data: unknown, response: Response): SandboxTenant => {
  const parsed = sandboxTenantSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const fetchSandboxTenants = async (signal: AbortSignal): Promise<SandboxTenant[]> => {
  const { data, response } = await cpClient.GET('/cp/sandbox/tenants', { signal });
  const parsed = z.object({ items: z.array(sandboxTenantSchema) }).safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data.items;
};

export const labelSandboxTenant = async (tenantId: string, input: { sandbox: boolean; reason: string }, idempotencyKey: string): Promise<SandboxTenant> => {
  const { data, response } = await cpClient.PUT('/cp/sandbox/tenants/{tenantId}', { params: { path: { tenantId }, header: { 'Idempotency-Key': idempotencyKey } }, body: input });
  return parseTenant(data, response);
};

export const forceSandboxState = async (tenantId: string, input: { state: SandboxState; reason: string }, idempotencyKey: string): Promise<SandboxTenant> => {
  const { data, response } = await cpClient.POST('/cp/sandbox/tenants/{tenantId}/state', { params: { path: { tenantId }, header: { 'Idempotency-Key': idempotencyKey } }, body: input });
  return parseTenant(data, response);
};

export const resetSandboxTenant = async (tenantId: string, reason: string, idempotencyKey: string): Promise<SandboxTenant> => {
  const { data, response } = await cpClient.POST('/cp/sandbox/tenants/{tenantId}/reset', { params: { path: { tenantId }, header: { 'Idempotency-Key': idempotencyKey } }, body: { reason } });
  return parseTenant(data, response);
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
