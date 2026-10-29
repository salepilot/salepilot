import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { dashboardKeys } from './queryKeys';
import { mapMetricsSummaryDtoToViewModel, type MetricsSummaryViewModel, type MetricsSummaryDto } from './mappers';

export const useDashboardMetrics = (range: string = '30d') => {
  const rangeMap: Record<string, '7d' | '30d' | '90d'> = {
    'last_7_days': '7d',
    '7d': '7d',
    'last_30_days': '30d',
    '30d': '30d',
    'last_90_days': '90d',
    '90d': '90d',
  };

  const validRange = rangeMap[range] || '30d';

  return useQuery<MetricsSummaryViewModel, Error>({
    queryKey: dashboardKeys.metrics(validRange),
    queryFn: async () => {
      const response = await apiClient.GET('/metrics/summary', {
        params: {
          query: { range: validRange },
        },
      });

      if (response.error || !response.data) {
        throw new Error('Error al cargar métricas del dashboard');
      }

      return mapMetricsSummaryDtoToViewModel(response.data as unknown as MetricsSummaryDto);
    },
    staleTime: 30_000,
  });
};
