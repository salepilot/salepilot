import { z } from 'zod';
import { cpRoleSchema } from '@salepilot/auth-rbac';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';
import type { AuditFilters } from '../lib/auditParams';

export const auditEntrySchema = z.object({
  id: z.string().min(1),
  at: z.string(),
  actor: z.object({ accountId: z.string(), role: cpRoleSchema }),
  action: z.string(),
  resource: z.object({ type: z.string(), id: z.string(), tenantId: z.string().nullish() }),
  origin: z.object({ ip: z.string(), userAgent: z.string() }),
  impersonationId: z.string().nullish(),
  reason: z.string().nullish(),
  summary: z.string(),
  prevHash: z.string(),
  hash: z.string(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

const auditPageSchema = z.object({ items: z.array(auditEntrySchema), nextCursor: z.string().nullable() });
export type AuditPage = z.infer<typeof auditPageSchema>;

export const AUDIT_PAGE_SIZE = 25;

/** Los días se cortan en la hora de Bogotá (UTC-5, sin horario de verano), como el resto del Control Plane. */
const startOfDay = (date: string): string => `${date}T00:00:00-05:00`;
const endOfDay = (date: string): string => `${date}T23:59:59.999-05:00`;

/** Una página del Audit Log, de la más reciente a la más antigua. `cursor` pide la siguiente. */
export const fetchAudit = async (filters: AuditFilters, cursor: string | null, signal: AbortSignal): Promise<AuditPage> => {
  const { data, response } = await cpClient.GET('/cp/audit', {
    params: {
      query: {
        ...(filters.action === '' ? {} : { action: filters.action }),
        ...(filters.tenantId === '' ? {} : { tenantId: filters.tenantId }),
        ...(filters.from === '' ? {} : { from: startOfDay(filters.from) }),
        ...(filters.to === '' ? {} : { to: endOfDay(filters.to) }),
        ...(cursor === null ? {} : { cursor }),
        limit: AUDIT_PAGE_SIZE,
      },
    },
    signal,
  });
  const parsed = auditPageSchema.safeParse(data);
  if (!parsed.success) {
    throw new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);
  }
  return parsed.data;
};
