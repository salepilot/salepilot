import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';

export const LIMIT_KEYS = ['messages_month', 'channels', 'seats', 'connectors', 'ai_tokens', 'import_rows_per_job', 'bookings_month', 'booking.professionals'] as const;
export type LimitKey = (typeof LIMIT_KEYS)[number];

const limitsSchema = z.object({
  messages_month: z.number(),
  channels: z.number(),
  seats: z.number(),
  connectors: z.number(),
  ai_tokens: z.number(),
  import_rows_per_job: z.number(),
  bookings_month: z.number(),
  'booking.professionals': z.number(),
});

export const billingSchema = z.object({
  tenantId: z.string(),
  subscription: z.object({
    plan: z.enum(['free', 'pro', 'business']),
    status: z.enum(['trialing', 'active', 'past_due', 'canceled', 'trial_expired']),
    billingInterval: z.enum(['month', 'year']).nullable(),
    trialEndsAt: z.string().nullable(),
    currentPeriodEnd: z.string().nullable(),
    cancelAtPeriodEnd: z.boolean(),
    subscribedAt: z.string().nullable(),
    priceCop: z.number().nullable(),
    nextPriceCop: z.number().nullable(),
    manual: z.boolean(),
    trialExtensions: z.number().int(),
  }),
  limits: limitsSchema,
  usage: limitsSchema,
  grants: z.array(z.object({ id: z.string(), limitKey: z.enum(LIMIT_KEYS), extra: z.number(), expiresAt: z.string(), reason: z.string(), grantedByRole: z.string(), createdAt: z.string(), active: z.boolean() })),
  policy: z.object({ maxTrialExtensions: z.number(), maxTrialExtensionDays: z.number(), maxManualPeriodDays: z.number() }),
});
export type TenantBilling = z.infer<typeof billingSchema>;

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);

const parseBilling = (data: unknown, response: Response): TenantBilling => {
  const parsed = billingSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const fetchTenantBilling = async (tenantId: string, signal: AbortSignal): Promise<TenantBilling> => {
  const { data, response } = await cpClient.GET('/cp/tenants/{tenantId}/billing', { params: { path: { tenantId } }, signal });
  return parseBilling(data, response);
};

export const extendTrial = async (tenantId: string, input: { days: number; reason: string }, key: string): Promise<TenantBilling> => {
  const { data, response } = await cpClient.POST('/cp/tenants/{tenantId}/billing/trial-extension', { params: { path: { tenantId }, header: { 'Idempotency-Key': key } }, body: input });
  return parseBilling(data, response);
};

export const setPlan = async (tenantId: string, input: { plan: 'pro' | 'business'; periodDays: number; reason: string }, key: string): Promise<TenantBilling> => {
  const { data, response } = await cpClient.PUT('/cp/tenants/{tenantId}/billing/plan', { params: { path: { tenantId }, header: { 'Idempotency-Key': key } }, body: input });
  return parseBilling(data, response);
};

export const grantQuota = async (tenantId: string, input: { limitKey: LimitKey; extra: number; expiresAt: string; reason: string }, key: string): Promise<TenantBilling> => {
  const { data, response } = await cpClient.POST('/cp/tenants/{tenantId}/billing/grants', { params: { path: { tenantId }, header: { 'Idempotency-Key': key } }, body: input });
  return parseBilling(data, response);
};

export const revokeQuota = async (tenantId: string, grantId: string, reason: string, key: string): Promise<TenantBilling> => {
  const { data, response } = await cpClient.POST('/cp/tenants/{tenantId}/billing/grants/{grantId}/revoke', { params: { path: { tenantId, grantId }, header: { 'Idempotency-Key': key } }, body: { reason } });
  return parseBilling(data, response);
};
