import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { botKeys } from './queryKeys';
import { EMPTY_METRICS_ERROR } from './bot.constants';

export type BotMetrics = components['schemas']['BotMetrics'];
export type BotMetricsRange = BotMetrics['range'];

/** Desempeño del bot en el periodo elegido (solo lectura). */
export const useBotMetrics = (range: BotMetricsRange) =>
  useQuery({
    queryKey: botKeys.metrics(range),
    queryFn: async (): Promise<BotMetrics> => {
      const { data } = await apiClient.GET('/bot/metrics', { params: { query: { range } } });
      if (!data) throw new Error(EMPTY_METRICS_ERROR);
      return data;
    },
    // Cambiar el periodo no vuelve al esqueleto: se atenúan las cifras vigentes.
    placeholderData: keepPreviousData,
  });
