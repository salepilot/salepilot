import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);

/** Valida la respuesta con Zod: lo que no cumple el esquema es un 502 propio, nunca un dato a medias en pantalla. */
const parseOr = <T extends z.ZodType>(schema: T, data: unknown, response: Response): z.infer<T> => {
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

/* ───────────────────────────── Planes ───────────────────────────── */

export const PLAN_IDS = ['plan_free', 'plan_pro', 'plan_business'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export const plansSchema = z.object({
  plans: z.array(z.object({ planId: z.enum(PLAN_IDS), name: z.string(), limits: z.record(z.string(), z.number().int()), features: z.record(z.string(), z.boolean()) })),
  version: z.number().int().min(1),
  updatedAt: z.string().nullable(),
  isDefault: z.boolean(),
});
export type Plans = z.infer<typeof plansSchema>;

export interface PlansInput {
  plans: Array<{ planId: PlanId; limits: Record<string, number>; features: Record<string, boolean> }>;
  reason: string;
  acknowledgeImpact?: boolean;
}

export const fetchPlans = async (signal: AbortSignal): Promise<Plans> => {
  const { data, response } = await cpClient.GET('/cp/plans', { signal });
  return parseOr(plansSchema, data, response);
};

export const savePlans = async (input: PlansInput, version: number, idempotencyKey: string): Promise<Plans> => {
  const { data, response } = await cpClient.PUT('/cp/plans', { params: { header: { 'If-Match': `"${version}"`, 'Idempotency-Key': idempotencyKey } }, body: input });
  return parseOr(plansSchema, data, response);
};

/** Negocios que el cambio afecta (viene en `details.impacts` del 409 `plan_change_impacts_tenants`). */
export const impactSchema = z.array(z.object({ planId: z.enum(PLAN_IDS), kind: z.enum(['limit', 'feature']), key: z.string(), from: z.union([z.number(), z.boolean()]), to: z.union([z.number(), z.boolean()]), affectedTenants: z.number().int() }));
export type PlanImpact = z.infer<typeof impactSchema>[number];

/* ───────────────────────────── Operación ───────────────────────────── */

export const opsSchema = z.object({
  generatedAt: z.string(),
  jobs: z.array(
    z.object({
      name: z.string(),
      lastRunAt: z.string().nullable(),
      status: z.enum(['never', 'completed', 'failed', 'skipped']),
      durationMs: z.number().nullable(),
      error: z.string().nullable(),
      trigger: z.enum(['cron', 'manual']).nullable(),
      summary: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])),
    }),
  ),
  queue: z.object({ queued: z.number(), running: z.number(), failed: z.number() }),
  mail: z.object({ day: z.string(), limit: z.number(), codes: z.number(), invitations: z.number(), bookings: z.number().nullable(), used: z.number(), remaining: z.number() }),
  webhooks: z.object({
    failures24h: z.number(),
    items: z.array(z.object({ id: z.string(), provider: z.enum(['payments', 'meta']), at: z.string(), status: z.number(), reason: z.enum(['invalid_signature', 'bad_payload', 'unknown_tenant', 'rate_limited', 'server_error', 'unavailable']), tenantId: z.string().nullable(), retryable: z.boolean() })),
  }),
});
export type Ops = z.infer<typeof opsSchema>;

const jobResultSchema = z.object({ name: z.string(), status: z.enum(['completed', 'failed', 'skipped']), durationMs: z.number(), error: z.string().nullable() });
export type JobResult = z.infer<typeof jobResultSchema>;

export const fetchOps = async (signal: AbortSignal): Promise<Ops> => {
  const { data, response } = await cpClient.GET('/cp/ops', { signal });
  return parseOr(opsSchema, data, response);
};

export const runJob = async (name: string, reason: string, idempotencyKey: string): Promise<JobResult> => {
  const { data, response } = await cpClient.POST('/cp/ops/jobs/{name}/run', { params: { path: { name }, header: { 'Idempotency-Key': idempotencyKey } }, body: { reason } });
  return parseOr(jobResultSchema, data, response);
};

/* ───────────────────────────── Privacidad ───────────────────────────── */

export const PRIVACY_STATUSES = ['pending', 'done', 'rejected'] as const;
export type PrivacyStatus = (typeof PRIVACY_STATUSES)[number];
export const PRIVACY_KINDS = ['erasure', 'export'] as const;
export const PRIVACY_CHANNELS = ['email', 'support', 'panel'] as const;

export const privacySchema = z.object({
  id: z.string().min(1),
  tenantId: z.string(),
  tenantName: z.string(),
  kind: z.enum(PRIVACY_KINDS),
  status: z.enum(PRIVACY_STATUSES),
  channel: z.enum(PRIVACY_CHANNELS),
  reference: z.string(),
  receivedAt: z.string(),
  dueAt: z.string(),
  overdue: z.boolean(),
  attendedAt: z.string().nullable(),
  attendedByRole: z.string().nullable(),
  outcome: z.enum(['done', 'rejected']).nullable(),
  evidence: z.string().nullable(),
});
export type PrivacyRequest = z.infer<typeof privacySchema>;

export interface PrivacyInput {
  tenantId: string;
  kind: (typeof PRIVACY_KINDS)[number];
  channel: (typeof PRIVACY_CHANNELS)[number];
  reference: string;
}

export const fetchPrivacy = async (status: PrivacyStatus | null, signal: AbortSignal): Promise<PrivacyRequest[]> => {
  const { data, response } = await cpClient.GET('/cp/privacy', { params: { query: status ? { status } : {} }, signal });
  return parseOr(z.object({ items: z.array(privacySchema) }), data, response).items;
};

export const createPrivacy = async (input: PrivacyInput, idempotencyKey: string): Promise<PrivacyRequest> => {
  const { data, response } = await cpClient.POST('/cp/privacy', { params: { header: { 'Idempotency-Key': idempotencyKey } }, body: input });
  return parseOr(privacySchema, data, response);
};

export const attendPrivacy = async (id: string, input: { outcome: 'done' | 'rejected'; evidence: string }, idempotencyKey: string): Promise<PrivacyRequest> => {
  const { data, response } = await cpClient.POST('/cp/privacy/{id}/attend', { params: { path: { id }, header: { 'Idempotency-Key': idempotencyKey } }, body: input });
  return parseOr(privacySchema, data, response);
};

/* ───────────────────────────── Soporte ───────────────────────────── */

export const SUPPORT_STATUSES = ['open', 'in_progress', 'waiting', 'resolved'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];
export const SUPPORT_KINDS = ['petition', 'complaint', 'claim', 'suggestion', 'support'] as const;
export const SUPPORT_PRIORITIES = ['low', 'normal', 'high'] as const;

export const supportSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().nullable(),
  tenantName: z.string().nullable(),
  kind: z.enum(SUPPORT_KINDS),
  subject: z.string(),
  summary: z.string(),
  priority: z.enum(SUPPORT_PRIORITIES),
  status: z.enum(SUPPORT_STATUSES),
  assigneeId: z.string().nullable(),
  assigneeLabel: z.string().nullable(),
  resolution: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  version: z.number().int().min(1),
});
export type SupportTicket = z.infer<typeof supportSchema>;

export interface SupportInput {
  tenantId: string | null;
  kind: (typeof SUPPORT_KINDS)[number];
  subject: string;
  summary: string;
  priority: (typeof SUPPORT_PRIORITIES)[number];
}

export const fetchSupport = async (status: SupportStatus | null, signal: AbortSignal): Promise<SupportTicket[]> => {
  const { data, response } = await cpClient.GET('/cp/support', { params: { query: status ? { status } : {} }, signal });
  return parseOr(z.object({ items: z.array(supportSchema) }), data, response).items;
};

export const createSupport = async (input: SupportInput, idempotencyKey: string): Promise<SupportTicket> => {
  const { data, response } = await cpClient.POST('/cp/support', { params: { header: { 'Idempotency-Key': idempotencyKey } }, body: input });
  return parseOr(supportSchema, data, response);
};

export const updateSupport = async (id: string, version: number, input: { status: SupportStatus; assignToMe?: boolean; resolution?: string }, idempotencyKey: string): Promise<SupportTicket> => {
  const { data, response } = await cpClient.PATCH('/cp/support/{id}', { params: { path: { id }, header: { 'If-Match': `"${version}"`, 'Idempotency-Key': idempotencyKey } }, body: input });
  return parseOr(supportSchema, data, response);
};

/* ───────────────────────────── Abuso ───────────────────────────── */

const blockSchema = z.object({ id: z.string().min(1), subjectId: z.string(), reason: z.string(), createdAt: z.string(), expiresAt: z.string(), releasedAt: z.string().nullable(), active: z.boolean() });
export type AbuseBlock = z.infer<typeof blockSchema>;

export const abuseSchema = z.object({
  windowHours: z.number(),
  thresholds: z.object({ rateLimited: z.number(), authFailures: z.number() }),
  subjects: z.array(z.object({ id: z.string(), kind: z.enum(['ip', 'tenant']), tenantId: z.string().nullable(), tenantName: z.string().nullable(), rateLimited: z.number(), authFailures: z.number(), lastAt: z.string(), block: blockSchema.nullable() })),
  blocks: z.array(blockSchema),
});
export type Abuse = z.infer<typeof abuseSchema>;

export const fetchAbuse = async (signal: AbortSignal): Promise<Abuse> => {
  const { data, response } = await cpClient.GET('/cp/abuse', { signal });
  return parseOr(abuseSchema, data, response);
};

export const createBlock = async (input: { subjectId: string; minutes: number; reason: string }, idempotencyKey: string): Promise<AbuseBlock> => {
  const { data, response } = await cpClient.POST('/cp/abuse/blocks', { params: { header: { 'Idempotency-Key': idempotencyKey } }, body: input });
  return parseOr(blockSchema, data, response);
};

export const releaseBlock = async (id: string, reason: string, idempotencyKey: string): Promise<AbuseBlock> => {
  const { data, response } = await cpClient.POST('/cp/abuse/blocks/{id}/release', { params: { path: { id }, header: { 'Idempotency-Key': idempotencyKey } }, body: { reason } });
  return parseOr(blockSchema, data, response);
};

/* ───────────────────────────── Negocios (selector) ───────────────────────────── */

export interface TenantOption {
  id: string;
  name: string;
}

/** Hasta 100 negocios (nombre e id) para elegir uno en un formulario; exige `tenant:read`. */
export const fetchTenantOptions = async (signal: AbortSignal): Promise<TenantOption[]> => {
  const { data, response } = await cpClient.GET('/cp/tenants', { params: { query: { sort: 'name', dir: 'asc', page: 1, pageSize: 100 } }, signal });
  return parseOr(z.object({ items: z.array(z.object({ id: z.string().min(1), name: z.string() })) }), data, response).items;
};

/* ───────────────────────────── Salud de los servicios ───────────────────────────── */

export const HEALTH_STATUSES = ['ok', 'degraded', 'down'] as const;
export const healthSchema = z.object({
  status: z.enum(HEALTH_STATUSES),
  environment: z.enum(['production', 'staging', 'sandbox']),
  checks: z.array(z.object({ name: z.string(), status: z.enum(HEALTH_STATUSES), latencyMs: z.number() })),
});
export type Health = z.infer<typeof healthSchema>;

/** Dependencias del servicio con su latencia medida; exige `sandbox:use`. */
export const fetchHealth = async (signal: AbortSignal): Promise<Health> => {
  const { data, response } = await cpClient.GET('/cp/sandbox/health', { signal });
  return parseOr(healthSchema, data, response);
};
