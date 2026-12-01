import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '../lib/dashboard.constants';
import type { DashboardParams } from '../lib/dashboardParams';
import { overviewSchema, type Overview } from './overviewSchema';

/** Pide los agregados del rango. `signal` cancela la petición anterior al cambiar un filtro. */
export const fetchOverview = async (params: DashboardParams, signal: AbortSignal): Promise<Overview> => {
  const { data, response } = await cpClient.GET('/cp/metrics/overview', {
    params: {
      query: {
        from: params.from,
        to: params.to,
        ...(params.status === null ? {} : { status: params.status }),
        ...(params.tenantId === null ? {} : { tenantId: params.tenantId }),
      },
    },
    signal,
  });
  const parsed = overviewSchema.safeParse(data);
  if (!parsed.success) {
    throw new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);
  }
  return parsed.data;
};
