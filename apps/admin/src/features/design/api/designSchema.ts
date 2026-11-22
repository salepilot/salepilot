import { z } from 'zod';
import { DENSITIES, FONT_PAIRS, HEX_PATTERN, INHERIT, RADII, SHADOWS, SPACINGS } from '../lib/design.constants';

const hex = z.string().regex(HEX_PATTERN);

const variantSchema = z.object({
  radius: z.enum([INHERIT, ...RADII]).optional(),
  density: z.enum([INHERIT, ...DENSITIES]).optional(),
});
export type ComponentVariant = z.infer<typeof variantSchema>;

/** Tokens de diseño (`CpDesignTokens`). Todo input externo se valida con Zod, también lo que el contrato tipa. */
export const tokensSchema = z.object({
  palette: z.object({ primary: hex, accent: hex, success: hex, warning: hex, danger: hex }),
  fontPair: z.enum(FONT_PAIRS),
  spacing: z.enum(SPACINGS),
  radius: z.enum(RADII),
  shadow: z.enum(SHADOWS),
  density: z.enum(DENSITIES),
  components: z.object({ button: variantSchema.optional(), input: variantSchema.optional(), table: variantSchema.optional(), card: variantSchema.optional() }),
});
export type DesignTokens = z.infer<typeof tokensSchema>;

export const draftSchema = z.object({
  tokens: tokensSchema,
  version: z.number().int().nonnegative(),
  updatedAt: z.string(),
  baseVersionId: z.string().nullable(),
});
export type DesignDraft = z.infer<typeof draftSchema>;

export const versionSchema = z.object({
  id: z.string().min(1),
  tokens: tokensSchema,
  note: z.string(),
  publishedAt: z.string(),
  publishedBy: z.string().nullable().optional(),
  active: z.boolean(),
  isDefault: z.boolean(),
});
export type DesignVersion = z.infer<typeof versionSchema>;

export const versionListSchema = z.object({ items: z.array(versionSchema) });
export type DesignVersionList = z.infer<typeof versionListSchema>;
