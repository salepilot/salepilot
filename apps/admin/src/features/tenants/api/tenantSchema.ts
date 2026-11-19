import { z } from 'zod';
import { cpRoleSchema } from '@salepilot/auth-rbac';
import { TENANT_STATUSES } from '../lib/tenants.constants';

/**
 * Negocio tal como lo entrega la API (`CpTenant`). Solo datos del negocio y agregados: el correo del propietario llega
 * enmascarado y la cuenta que suspendió, solo como rol. Todo input externo se valida con Zod, también lo que el contrato tipa.
 */
export const tenantSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  slug: z.string(),
  status: z.enum(TENANT_STATUSES),
  plan: z.string(),
  usersCount: z.number().int().nonnegative(),
  openOrdersCount: z.number().int().nonnegative(),
  ownerContactMasked: z.string().nullable(),
  suspendedAt: z.string().nullable(),
  suspendedReason: z.string().nullable(),
  suspendedByRole: cpRoleSchema.nullable(),
  createdAt: z.string(),
});
export type Tenant = z.infer<typeof tenantSchema>;

export const tenantPageSchema = z.object({
  items: z.array(tenantSchema),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().nonnegative(),
});
export type TenantPage = z.infer<typeof tenantPageSchema>;
