import type { paths } from '@/shared/api/schema';
import { formatCurrencyCOP, formatDuration, formatNumber, toMetricCurrency, toMetricNumber, type MetricNumber } from '@/shared/i18n';

export type MetricsSummaryDto =
  paths['/metrics/summary']['get']['responses'][200]['content']['application/json'];

export interface KpiViewModel {
  value: number;
  formattedValue: string;
  /** Cifra preparada para la tarjeta: abreviada si es grande y con el exacto a mano. */
  metric?: MetricNumber;
  variation: number;
}

export interface MetricsSummaryViewModel {
  kpis: {
    totalConversations: KpiViewModel;
    closedSales: KpiViewModel;
    totalRevenueCop: KpiViewModel;
    avgResponseTimeSeconds: KpiViewModel;
  };
  dailySeries: MetricsSummaryDto['dailySeries'];
  /** false cuando el periodo no tiene conversaciones ni ventas: se muestra el estado vacío. */
  hasActivity: boolean;
}

export const mapMetricsSummaryDtoToViewModel = (
  dto: MetricsSummaryDto
): MetricsSummaryViewModel => ({
  kpis: {
    totalConversations: {
      value: dto.kpis.totalConversations.current,
      formattedValue: formatNumber(dto.kpis.totalConversations.current),
      metric: toMetricNumber(dto.kpis.totalConversations.current),
      variation: dto.kpis.totalConversations.changePercentage,
    },
    closedSales: {
      value: dto.kpis.closedSales.current,
      formattedValue: formatNumber(dto.kpis.closedSales.current),
      metric: toMetricNumber(dto.kpis.closedSales.current),
      variation: dto.kpis.closedSales.changePercentage,
    },
    totalRevenueCop: {
      value: dto.kpis.totalRevenueCop.current,
      formattedValue: formatCurrencyCOP(dto.kpis.totalRevenueCop.current),
      metric: toMetricCurrency(dto.kpis.totalRevenueCop.current),
      variation: dto.kpis.totalRevenueCop.changePercentage,
    },
    avgResponseTimeSeconds: {
      value: dto.kpis.avgResponseTimeSeconds.current,
      formattedValue: formatDuration(dto.kpis.avgResponseTimeSeconds.current),
      variation: dto.kpis.avgResponseTimeSeconds.changePercentage,
    },
  },
  dailySeries: dto.dailySeries,
  hasActivity: dto.kpis.totalConversations.current > 0 || dto.kpis.closedSales.current > 0,
});
