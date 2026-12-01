import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';

export const overrideSchema = z.object({
  scope: z.object({ kind: z.enum(['tenant', 'segment']), id: z.string().min(1) }),
  enabled: z.boolean(),
});
export type FlagOverride = z.infer<typeof overrideSchema>;

export const flagSchema = z.object({
  key: z.string().min(1),
  description: z.string(),
  enabled: z.boolean(),
  overrides: z.array(overrideSchema),
  version: z.number().int().min(1),
  updatedAt: z.string().nullish(),
});
export type Flag = z.infer<typeof flagSchema>;

const flagsSchema = z.object({ items: z.array(flagSchema) });

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);

export const fetchFlags = async (signal: AbortSignal): Promise<Flag[]> => {
  const { data, response } = await cpClient.GET('/cp/flags', { signal });
  const parsed = flagsSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data.items;
};

/** Guarda una bandera con la versión que se editó (`If-Match`); si otra persona la cambió antes, el servidor responde 409. */
export const saveFlag = async (
  flag: Pick<Flag, 'key' | 'version' | 'enabled' | 'overrides'>,
  idempotencyKey: string,
): Promise<Flag> => {
  const { data, response } = await cpClient.PUT('/cp/flags/{key}', {
    params: { path: { key: flag.key }, header: { 'If-Match': `"${flag.version}"`, 'Idempotency-Key': idempotencyKey } },
    body: { enabled: flag.enabled, overrides: flag.overrides },
  });
  const parsed = flagSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
