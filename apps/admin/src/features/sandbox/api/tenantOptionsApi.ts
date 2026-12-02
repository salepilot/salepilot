import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';

export interface TenantOption {
  id: string;
  name: string;
}

/** Hasta 100 negocios (nombre e id) para elegir cuál etiquetar; exige `tenant:read`. */
export const fetchTenantOptions = async (signal: AbortSignal): Promise<TenantOption[]> => {
  const { data, response } = await cpClient.GET('/cp/tenants', { params: { query: { sort: 'name', dir: 'asc', page: 1, pageSize: 100 } }, signal });
  const parsed = z.object({ items: z.array(z.object({ id: z.string().min(1), name: z.string() })) }).safeParse(data);
  if (!parsed.success) throw new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);
  return parsed.data.items;
};
