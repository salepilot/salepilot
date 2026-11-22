import { z } from 'zod';
import { SCOPE_KINDS } from '../lib/flags.constants';

/** Bandera tal como la entrega la API (`CpFlag`). Todo input externo se valida con Zod, también lo que el contrato tipa. */
export const flagOverrideSchema = z.object({
  scope: z.object({ kind: z.enum(SCOPE_KINDS), id: z.string().min(1) }),
  enabled: z.boolean(),
});
export type FlagOverride = z.infer<typeof flagOverrideSchema>;

export const flagSchema = z.object({
  key: z.string().min(1),
  description: z.string(),
  enabled: z.boolean(),
  overrides: z.array(flagOverrideSchema),
  version: z.number().int().nonnegative(),
  updatedAt: z.string().optional(),
});
export type Flag = z.infer<typeof flagSchema>;

export const flagListSchema = z.object({ items: z.array(flagSchema) });
export type FlagList = z.infer<typeof flagListSchema>;
