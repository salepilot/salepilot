import { ApiError, CLIENT_HEADERS, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '../lib/flags.constants';
import { flagListSchema, flagSchema, type Flag, type FlagList, type FlagOverride } from './flagSchema';

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? '');

export const fetchFlags = async (signal: AbortSignal): Promise<FlagList> => {
  const { data, response } = await cpClient.GET('/cp/flags', { signal });
  const parsed = flagListSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export interface FlagChange {
  enabled: boolean;
  overrides: FlagOverride[];
}

/**
 * Guarda una bandera. `version` viaja en `If-Match` (409 si ya cambió). La clave de idempotencia la fija quien llama:
 * una por intento y la misma en los reintentos.
 */
export const saveFlag = async (key: string, change: FlagChange, reason: string, version: number, idempotencyKey: string): Promise<Flag> => {
  const { data, response } = await cpClient.PUT('/cp/flags/{key}', {
    params: { path: { key }, header: { ...CLIENT_HEADERS, 'If-Match': `"${version}"`, 'Idempotency-Key': idempotencyKey } },
    body: { enabled: change.enabled, overrides: change.overrides, reason },
  });
  const parsed = flagSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
