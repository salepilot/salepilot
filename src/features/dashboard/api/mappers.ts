export interface KpiMetricDto {
  current: number;
  previous: number;
  changePercentage: number;
}

export interface DailyPointDto {
  date: string;
  conversations: number;
  sales: number;
  revenueCop: number;
}

export interface MetricsSummaryDto {
  kpis: {
    totalConversations: KpiMetricDto;
    avgResponseTimeSeconds: KpiMetricDto;
    botResolutionRate: KpiMetricDto;
    handoverRate: KpiMetricDto;
    orderConversion: KpiMetricDto;
    totalRevenueCop: KpiMetricDto;
    avgTicketCop: KpiMetricDto;
  };
  dailySeries: DailyPointDto[];
}

export interface KpiViewModel {
  value: number;
  formattedValue: string;
  variation: number;
}

export interface MetricsSummaryViewModel {
  kpis: {
    totalConversations: KpiViewModel;
    avgResponseTimeSeconds: KpiViewModel;
    botResolutionRate: KpiViewModel;
    handoverRate: KpiViewModel;
    orderConversion: KpiViewModel;
    totalRevenueCop: KpiViewModel;
    avgTicketCop: KpiViewModel;
  };
  dailySeries: DailyPointDto[];
}

import { formatCurrencyCOP, formatDuration, formatNumber } from '@/shared/i18n';

export const mapMetricsSummaryDtoToViewModel = (dto: MetricsSummaryDto): MetricsSummaryViewModel => {
  return {
    kpis: {
      totalConversations: {
        value: dto.kpis.totalConversations.current,
        formattedValue: formatNumber(dto.kpis.totalConversations.current),
        variation: dto.kpis.totalConversations.changePercentage,
      },
      avgResponseTimeSeconds: {
        value: dto.kpis.avgResponseTimeSeconds.current,
        formattedValue: formatDuration(dto.kpis.avgResponseTimeSeconds.current),
        variation: dto.kpis.avgResponseTimeSeconds.changePercentage,
      },
      botResolutionRate: {
        value: dto.kpis.botResolutionRate.current,
        formattedValue: `${dto.kpis.botResolutionRate.current}%`,
        variation: dto.kpis.botResolutionRate.changePercentage,
      },
      handoverRate: {
        value: dto.kpis.handoverRate.current,
        formattedValue: `${dto.kpis.handoverRate.current}%`,
        variation: dto.kpis.handoverRate.changePercentage,
      },
      orderConversion: {
        value: dto.kpis.orderConversion.current,
        formattedValue: `${dto.kpis.orderConversion.current}%`,
        variation: dto.kpis.orderConversion.changePercentage,
      },
      totalRevenueCop: {
        value: dto.kpis.totalRevenueCop.current,
        formattedValue: formatCurrencyCOP(dto.kpis.totalRevenueCop.current),
        variation: dto.kpis.totalRevenueCop.changePercentage,
      },
      avgTicketCop: {
        value: dto.kpis.avgTicketCop.current,
        formattedValue: formatCurrencyCOP(dto.kpis.avgTicketCop.current),
        variation: dto.kpis.avgTicketCop.changePercentage,
      },
    },
    dailySeries: dto.dailySeries,
  };
};
