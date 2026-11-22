import { ApiError, CLIENT_HEADERS, cpAccountListSchema, cpAccountSchema, cpClient, type CpAccount } from '@/shared/api';
import { INVALID_RESPONSE } from '../lib/accounts.constants';

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? '');

/** Cuentas del Control Plane (`cprole:manage`). `signal` cancela la petición anterior. */
export const fetchAccounts = async (signal: AbortSignal): Promise<CpAccount[]> => {
  const { data, response } = await cpClient.GET('/cp/accounts', { signal });
  const parsed = cpAccountListSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data.items;
};

/**
 * Restablece el segundo factor de otra cuenta (solo SUPER_ADMIN, nunca la propia; lo decide el servidor). La clave de
 * idempotencia la fija quien llama: una por intento y la misma en los reintentos.
 */
export const resetAccountMfa = async (accountId: string, reason: string, idempotencyKey: string): Promise<CpAccount> => {
  const { data, response } = await cpClient.POST('/cp/accounts/{accountId}/mfa/reset', {
    params: { path: { accountId }, header: { ...CLIENT_HEADERS, 'Idempotency-Key': idempotencyKey } },
    body: { reason },
  });
  const parsed = cpAccountSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
