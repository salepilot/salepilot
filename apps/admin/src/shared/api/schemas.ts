import { z } from 'zod';
import { cpPermissionSchema, cpRoleSchema } from '@salepilot/auth-rbac';

/** Todo input externo se valida con Zod, también lo que el contrato ya tipa: el contrato es un acuerdo, no una garantía. */
export const cpAccountSchema = z.object({
  id: z.string().min(1),
  email: z.string().min(1),
  fullName: z.string(),
  role: cpRoleSchema,
  permissions: z.array(cpPermissionSchema),
  mfaEnabled: z.boolean(),
});
export type CpAccount = z.infer<typeof cpAccountSchema>;

export const cpSessionSchema = z.object({
  accessToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
  account: cpAccountSchema,
});
export type CpSession = z.infer<typeof cpSessionSchema>;

export const cpLoginResponseSchema = z.object({
  mfaToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
});
export type CpLoginResponse = z.infer<typeof cpLoginResponseSchema>;
