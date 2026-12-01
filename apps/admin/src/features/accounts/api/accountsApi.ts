import { z } from 'zod';
import type { CpPermission, CpRole } from '@salepilot/auth-rbac';
import { ApiError, cpAccountSchema, cpClient, type CpAccount } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';

const listSchema = z.object({ items: z.array(cpAccountSchema) });

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);

export const fetchAccounts = async (signal: AbortSignal): Promise<CpAccount[]> => {
  const { data, response } = await cpClient.GET('/cp/accounts', { signal });
  const parsed = listSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data.items;
};

/** Cambia rol y permisos extra de una cuenta del Control Plane. Una clave de idempotencia por intento. */
export const setAccountRole = async (
  accountId: string,
  input: { role: CpRole; extraPermissions: CpPermission[] },
  idempotencyKey: string,
): Promise<CpAccount> => {
  const { data, response } = await cpClient.PUT('/cp/accounts/{accountId}/role', {
    params: { path: { accountId }, header: { 'Idempotency-Key': idempotencyKey } },
    body: input,
  });
  const parsed = cpAccountSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
