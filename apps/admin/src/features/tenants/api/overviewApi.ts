import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);

export const tenantOverviewSchema = z.object({
  tenantId: z.string(),
  channels: z.array(z.object({ type: z.enum(['whatsapp', 'instagram', 'messenger', 'webchat']), status: z.enum(['connected', 'needs_attention', 'disconnected']), statusReason: z.enum(['token_expired', 'permission_revoked', 'provider_error']).nullable(), connectedAt: z.string(), lastSyncAt: z.string().nullable() })),
  store: z.object({ status: z.enum(['none', 'draft', 'published', 'suspended']) }),
  integrations: z.array(z.object({ provider: z.string(), status: z.enum(['connected', 'syncing', 'sync_error', 'disconnected']), lastErrorCode: z.string().nullable(), lastSyncAt: z.string().nullable() })),
  usage: z.object({ limits: z.record(z.string(), z.number()), used: z.record(z.string(), z.number()) }),
  recentAudit: z.array(z.object({ id: z.string(), at: z.string(), action: z.string(), summary: z.string() })),
});
export type TenantOverview = z.infer<typeof tenantOverviewSchema>;

export const fetchTenantOverview = async (tenantId: string, signal: AbortSignal): Promise<TenantOverview> => {
  const { data, response } = await cpClient.GET('/cp/tenants/{tenantId}/overview', { params: { path: { tenantId } }, signal });
  const parsed = tenantOverviewSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

