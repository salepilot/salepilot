import { z } from 'zod';
import { cpRoleSchema } from '@salepilot/auth-rbac';

export const USER_STATUSES = ['active', 'invited', 'suspended'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const TENANT_ROLES = ['owner', 'admin', 'agent', 'viewer'] as const;
export type TenantRole = (typeof TENANT_ROLES)[number];

/**
 * Persona de un negocio tal como la entrega la API (`CpUser`): el correo llega enmascarado y no hay contraseñas, tokens
 * ni datos de clientes finales. Todo input externo se valida con Zod, también lo que el contrato tipa.
 */
export const userSchema = z.object({
  id: z.string().min(1),
  emailMasked: z.string(),
  fullName: z.string(),
  status: z.enum(USER_STATUSES),
  memberships: z.array(z.object({ tenantId: z.string().min(1), tenantName: z.string(), role: z.enum(TENANT_ROLES) })),
  lastActiveAt: z.string().nullish(),
});
export type User = z.infer<typeof userSchema>;

export const userPageSchema = z.object({
  items: z.array(userSchema),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().nonnegative(),
});
export type UserPage = z.infer<typeof userPageSchema>;

/** Negocios que se pueden elegir al invitar: solo identificador y nombre. */
export const tenantOptionsSchema = z.object({ items: z.array(z.object({ id: z.string().min(1), name: z.string() })) });
export type TenantOption = z.infer<typeof tenantOptionsSchema>['items'][number];

export const impersonationSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  tenantId: z.string().min(1),
  actor: z.object({ accountId: z.string(), role: cpRoleSchema }),
  reason: z.string(),
  mode: z.enum(['read_only', 'read_write']),
  startedAt: z.string(),
  expiresAt: z.string(),
});
export type Impersonation = z.infer<typeof impersonationSchema>;
