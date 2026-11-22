import { ApiError, CLIENT_HEADERS, cpClient } from '@/shared/api';
import { INVALID_RESPONSE, PAGE_SIZE } from '../lib/tenants.constants';
import type { TenantsParams } from '../lib/tenantsParams';
import { tenantPageSchema, tenantSchema, type Tenant, type TenantPage } from './tenantSchema';

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? '');

/** Una página del listado, con búsqueda, estado, orden y página resueltos en el servidor. `signal` cancela la petición anterior. */
export const fetchTenants = async (params: TenantsParams, signal: AbortSignal): Promise<TenantPage> => {
  const { data, response } = await cpClient.GET('/cp/tenants', {
    params: {
      query: {
        ...(params.q === '' ? {} : { q: params.q }),
        ...(params.status === null ? {} : { status: params.status }),
        sort: params.sort,
        dir: params.dir,
        page: params.page,
        pageSize: PAGE_SIZE,
      },
    },
    signal,
  });
  const parsed = tenantPageSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const fetchTenant = async (tenantId: string, signal: AbortSignal): Promise<Tenant> => {
  const { data, response } = await cpClient.GET('/cp/tenants/{tenantId}', { params: { path: { tenantId } }, signal });
  const parsed = tenantSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export type TenantTransition = 'suspend' | 'activate';

/**
 * Suspende o reactiva. La clave de idempotencia la fija quien llama: una por intento y la misma en los reintentos,
 * así repetir la petición no repite el efecto.
 */
export const changeTenantState = async (
  transition: TenantTransition,
  tenantId: string,
  reason: string,
  idempotencyKey: string,
): Promise<Tenant> => {
  const options = { params: { path: { tenantId }, header: { ...CLIENT_HEADERS, 'Idempotency-Key': idempotencyKey } }, body: { reason } } as const;
  const { data, response } =
    transition === 'suspend'
      ? await cpClient.POST('/cp/tenants/{tenantId}/suspend', options)
      : await cpClient.POST('/cp/tenants/{tenantId}/activate', options);
  const parsed = tenantSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
