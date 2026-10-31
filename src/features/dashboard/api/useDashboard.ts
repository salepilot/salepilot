import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { dashboardKeys } from './queryKeys';
import { mapMetricsSummaryDtoToViewModel, type MetricsSummaryViewModel } from './mappers';
import { DEFAULT_RANGE, EMPTY_METRICS_ERROR, type DashboardRange } from './dashboard.constants';

export const useDashboardMetrics = (range: DashboardRange = DEFAULT_RANGE) =>
  useQuery<MetricsSummaryViewModel, Error>({
    queryKey: dashboardKeys.metrics(range),
    queryFn: async () => {
      const { data } = await apiClient.GET('/metrics/summary', { params: { query: { range } } });
      if (!data) throw new Error(EMPTY_METRICS_ERROR);
      return mapMetricsSummaryDtoToViewModel(data);
    },
    staleTime: 30_000,
    // Al cambiar el periodo se conservan los datos visibles: es una recarga, no una primera carga.
    placeholderData: keepPreviousData,
  });
