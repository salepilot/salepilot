import { useCpQuery } from '@/shared/api';
import { fetchOverview } from '../api/metricsApi';
import type { Overview } from '../api/overviewSchema';
import { REVALIDATE_AFTER_MS } from '../lib/dashboard.constants';
import type { DashboardParams } from '../lib/dashboardParams';

export interface OverviewState {
  data: Overview | null;
  error: unknown;
  /** Primera carga sin datos que mostrar (esqueleto). */
  isLoading: boolean;
  /** Recarga con datos visibles (indicador discreto, sin esqueleto). */
  isRefreshing: boolean;
  updatedAt: Date | null;
  refresh: () => void;
}

/**
 * Consulta del dashboard sobre `useCpQuery` (R10-CP-07): una petición por cambio de filtros o por «Actualizar». Sin
 * polling: revalida al volver a la pestaña cuando pasaron `REVALIDATE_AFTER_MS`.
 */
export const useOverview = (params: DashboardParams, enabled: boolean): OverviewState => {
  const { from, to, status, tenantId } = params;
  const query = useCpQuery(
    `${from}|${to}|${status ?? ''}|${tenantId ?? ''}`,
    (signal) => fetchOverview({ from, to, status, tenantId, view: 'chart' }, signal),
    enabled,
    { revalidateOnVisibleAfterMs: REVALIDATE_AFTER_MS },
  );
  return {
    data: query.data,
    error: query.error,
    isLoading: query.isLoading,
    isRefreshing: query.isRefreshing,
    updatedAt: query.updatedAt,
    refresh: query.refresh,
  };
};
