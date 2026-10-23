import { createMoney, type Money } from '@/shared/api/money';

export interface MetricsSummaryDto {
  period: {
    range: string;
    startDate: string;
    endDate: string;
  };
  revenue: {
    total: number;
    currency: string;
    previousPeriodTotal?: number | undefined;
    changePercentage?: number | undefined;
  };
  orders: {
    total: number;
    confirmed: number;
    cancelled: number;
  };
  conversations: {
    total: number;
    botHandled: number;
    humanHandled: number;
    avgResponseTimeSeconds?: number | undefined;
  };
  conversionRate: number;
}

export interface MetricsSummaryViewModel {
  period: {
    range: string;
    startDate: Date;
    endDate: Date;
  };
  revenue: {
    total: Money;
    previousPeriodTotal?: Money | undefined;
    changePercentage?: number | undefined;
  };
  orders: {
    total: number;
    confirmed: number;
    cancelled: number;
  };
  conversations: {
    total: number;
    botHandled: number;
    humanHandled: number;
    avgResponseTimeSeconds?: number | undefined;
  };
  conversionRate: number;
}

export const mapMetricsSummaryDtoToViewModel = (dto: MetricsSummaryDto): MetricsSummaryViewModel => {
  const currency = dto.revenue.currency || 'COP';

  return {
    period: {
      range: dto.period.range,
      startDate: new Date(dto.period.startDate),
      endDate: new Date(dto.period.endDate),
    },
    revenue: {
      total: createMoney(dto.revenue.total, currency),
      ...(dto.revenue.previousPeriodTotal !== undefined
        ? { previousPeriodTotal: createMoney(dto.revenue.previousPeriodTotal, currency) }
        : {}),
      ...(dto.revenue.changePercentage !== undefined
        ? { changePercentage: dto.revenue.changePercentage }
        : {}),
    },
    orders: dto.orders,
    conversations: dto.conversations,
    conversionRate: dto.conversionRate,
  };
};
