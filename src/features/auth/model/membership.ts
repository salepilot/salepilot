import { z } from 'zod';

/** Negocio al que pertenece la persona (contrato 0.2, GET /auth/me → memberships). */
const membershipSchema = z.object({
  tenantId: z.string(),
  name: z.string(),
  role: z.enum(['owner', 'admin', 'agent', 'viewer']),
});

export type Membership = z.infer<typeof membershipSchema>;

/** Valida solo lo que el front usa; una respuesta inesperada se trata como «sin negocios adicionales». */
export const parseMemberships = (value: unknown): Membership[] => {
  const parsed = z.array(membershipSchema).safeParse(value);
  return parsed.success ? parsed.data : [];
};
