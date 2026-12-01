import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';
import { COMPONENT_DENSITIES, COMPONENT_RADII, DENSITIES, FONT_PAIRS, RADII, SHADOWS, SPACINGS } from '../lib/design.constants';

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const variant = z.object({ radius: z.enum(COMPONENT_RADII).optional(), density: z.enum(COMPONENT_DENSITIES).optional() });

export const tokensSchema = z.object({
  palette: z.object({ primary: hex, accent: hex, success: hex, warning: hex, danger: hex }),
  fontPair: z.enum(FONT_PAIRS),
  spacing: z.enum(SPACINGS),
  radius: z.enum(RADII),
  shadow: z.enum(SHADOWS),
  density: z.enum(DENSITIES),
  components: z.object({ button: variant.optional(), input: variant.optional(), table: variant.optional(), card: variant.optional() }),
});
export type DesignTokens = z.infer<typeof tokensSchema>;

export const draftSchema = z.object({
  tokens: tokensSchema,
  version: z.number().int().min(0),
  updatedAt: z.string(),
  baseVersionId: z.string().nullable(),
});
export type DesignDraft = z.infer<typeof draftSchema>;

export const versionSchema = z.object({
  id: z.string().min(1),
  tokens: tokensSchema,
  note: z.string(),
  publishedAt: z.string(),
  publishedBy: z.string().nullish(),
  active: z.boolean(),
  isDefault: z.boolean(),
});
export type DesignVersion = z.infer<typeof versionSchema>;

const versionsSchema = z.object({ items: z.array(versionSchema) });

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);

export const fetchActive = async (signal: AbortSignal): Promise<DesignVersion> => {
  const { data, response } = await cpClient.GET('/cp/design/active', { signal });
  const parsed = versionSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const fetchDraft = async (signal: AbortSignal): Promise<DesignDraft> => {
  const { data, response } = await cpClient.GET('/cp/design/draft', { signal });
  const parsed = draftSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const fetchVersions = async (signal: AbortSignal): Promise<DesignVersion[]> => {
  const { data, response } = await cpClient.GET('/cp/design/versions', { signal });
  const parsed = versionsSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data.items;
};

/** Guarda el borrador con la versión que se editó (`If-Match`); otra persona lo cambió → 409 `version_conflict`. */
export const saveDraft = async (tokens: DesignTokens, version: number): Promise<DesignDraft> => {
  const { data, response } = await cpClient.PUT('/cp/design/draft', { params: { header: { 'If-Match': `"${version}"` } }, body: tokens });
  const parsed = draftSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const publishDraft = async (note: string, version: number, idempotencyKey: string): Promise<DesignVersion> => {
  const { data, response } = await cpClient.POST('/cp/design/publish', {
    params: { header: { 'If-Match': `"${version}"`, 'Idempotency-Key': idempotencyKey } },
    body: { note },
  });
  const parsed = versionSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const rollbackDesign = async (versionId: string, reason: string, idempotencyKey: string): Promise<DesignVersion> => {
  const { data, response } = await cpClient.POST('/cp/design/rollback', {
    params: { header: { 'Idempotency-Key': idempotencyKey } },
    body: { versionId, reason },
  });
  const parsed = versionSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
