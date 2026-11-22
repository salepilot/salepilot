import { z } from 'zod';
import { TENANT_ROLES, USER_STATUSES } from '../lib/users.constants';

/**
 * Persona de un negocio (`CpUser`). El correo llega SIEMPRE enmascarado: el Control Plane no recibe datos personales
 * completos ni hay manera de revelarlos (no hay campo para ello en el contrato).
 */
export const userSchema = z.object({
  id: z.string().min(1),
  emailMasked: z.string(),
  fullName: z.string(),
  status: z.enum(USER_STATUSES),
  memberships: z.array(z.object({ tenantId: z.string().min(1), tenantName: z.string(), role: z.enum(TENANT_ROLES) })),
  lastActiveAt: z.string().nullable().optional(),
});
export type CpUser = z.infer<typeof userSchema>;

export const userPageSchema = z.object({
  items: z.array(userSchema),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().nonnegative(),
});
export type UserPage = z.infer<typeof userPageSchema>;
