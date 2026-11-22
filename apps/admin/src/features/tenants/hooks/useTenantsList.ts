import { useCpQuery } from '@/shared/api';
import { fetchTenants } from '../api/tenantsApi';
import type { TenantPage } from '../api/tenantSchema';
import type { TenantsParams } from '../lib/tenantsParams';

export interface TenantsListState {
  data: TenantPage | null;
  error: unknown;
  /** Primera carga sin datos que mostrar (esqueleto con dimensiones finales). */
  isLoading: boolean;
  /** Recarga con datos visibles (datos atenuados e indicador, sin esqueleto). */
  isRefreshing: boolean;
  refresh: () => void;
}

/**
 * Consulta del listado sobre `useCpQuery` (R10-CP-07): UNA petición por cambio de búsqueda, estado, orden o página,
 * cancelando la anterior y conservando los datos mientras recarga o si la recarga falla.
 */
export const useTenantsList = (params: TenantsParams, enabled: boolean): TenantsListState => {
  const { q, status, sort, dir, page } = params;
  const query = useCpQuery(
    `${q}|${status ?? ''}|${sort}|${dir}|${page}`,
    (signal) => fetchTenants({ q, status, sort, dir, page }, signal),
    enabled,
  );
  return { data: query.data, error: query.error, isLoading: query.isLoading, isRefreshing: query.isRefreshing, refresh: query.refresh };
};
