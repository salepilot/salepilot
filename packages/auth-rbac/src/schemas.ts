import { z } from 'zod';
import { IMPERSONATION_LIMITS } from './policy';
import { cpPermissionSchema } from './permissions';
import { cpRoleSchema } from './roles';

/** Motivo obligatorio de una suplantación: queda en el Audit Log. */
export const impersonationReasonSchema = z
  .string()
  .trim()
  .min(IMPERSONATION_LIMITS.reasonMinLength)
  .max(IMPERSONATION_LIMITS.reasonMaxLength);

export const impersonationModeSchema = z.enum(['read_only', 'read_write']);
export type ImpersonationMode = z.infer<typeof impersonationModeSchema>;

/** Claims del access token del Control Plane (audiencia `cp`, distinta de la del panel). */
export const cpAccessClaimsSchema = z.object({
  sub: z.string().min(1),
  aud: z.literal('cp'),
  role: cpRoleSchema,
  extraPermissions: z.array(cpPermissionSchema).optional(),
  mfa: z.literal(true),
  exp: z.number().int().positive(),
});
export type CpAccessClaims = z.infer<typeof cpAccessClaimsSchema>;

/** Claims de una sesión suplantada: `act` es quien actúa; `sub`, la persona suplantada. Siempre con motivo y vencimiento. */
export const impersonationClaimsSchema = z.object({
  sub: z.string().min(1),
  tenantId: z.string().min(1),
  act: z.object({ accountId: z.string().min(1), role: cpRoleSchema }),
  reason: impersonationReasonSchema,
  mode: impersonationModeSchema,
  exp: z.number().int().positive(),
});
export type ImpersonationClaims = z.infer<typeof impersonationClaimsSchema>;
