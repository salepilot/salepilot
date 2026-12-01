import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';

const keysSchema = z.object({ items: z.array(z.object({ key: z.string().min(1) })) });

/**
 * Claves del catálogo de banderas para elegir cuáles forzar en un escenario. Pide `/cp/flags` (permiso `flags:read`):
 * una feature no importa de otra, así que lee solo lo que necesita con su propio esquema.
 */
export const fetchFlagKeys = async (signal: AbortSignal): Promise<string[]> => {
  const { data, response } = await cpClient.GET('/cp/flags', { signal });
  const parsed = keysSchema.safeParse(data);
  if (!parsed.success) {
    throw new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);
  }
  return parsed.data.items.map((item) => item.key);
};
