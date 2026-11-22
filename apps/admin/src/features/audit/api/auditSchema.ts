import { z } from 'zod';
import { cpRoleSchema } from '@salepilot/auth-rbac';

/** Registro del Audit Log (`CpAuditEntry`). Solo lectura; el resumen no lleva datos personales ni secretos. */
export const auditEntrySchema = z.object({
  id: z.string().min(1),
  at: z.string(),
  actor: z.object({ accountId: z.string(), role: cpRoleSchema }),
  action: z.string(),
  resource: z.object({ type: z.string(), id: z.string(), tenantId: z.string().nullable().optional() }),
  origin: z.object({ ip: z.string(), userAgent: z.string() }),
  impersonationId: z.string().nullable().optional(),
  reason: z.string().nullable().optional(),
  summary: z.string(),
  prevHash: z.string(),
  hash: z.string(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

export const auditPageSchema = z.object({ items: z.array(auditEntrySchema), nextCursor: z.string().nullable() });
export type AuditPage = z.infer<typeof auditPageSchema>;
