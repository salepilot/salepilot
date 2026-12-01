import type { components } from '@salepilot/contract';

/** PROPUESTA (ajustable): zona con la que se agrupan los días mientras el negocio no tenga una propia. */
export const METRICS_TIMEZONE = 'America/Bogota';

export type MetricsRange = '7d' | '30d' | '90d';
export const DAYS_BY_RANGE: Readonly<Record<MetricsRange, number>> = { '7d': 7, '30d': 30, '90d': 90 };

/** Cifras por día calendario (`YYYY-MM-DD` en la zona del negocio). */
export interface DailyActivity {
  conversations: ReadonlyMap<string, number>;
  /** Ventas cerradas del día y lo cobrado (sin lo reembolsado). */
  sales: ReadonlyMap<string, { count: number; revenueCop: number }>;
  /** Respuestas dadas ese día: cuántas y la suma de segundos desde el mensaje del cliente. */
  replies: ReadonlyMap<string, { count: number; totalSeconds: number }>;
}

type KpiKey = 'totalConversations' | 'closedSales' | 'totalRevenueCop' | 'avgResponseTimeSeconds';

export interface MetricsSummary {
  kpis: Record<KpiKey, components['schemas']['KpiMetric']>;
  dailySeries: Array<{ date: string; conversations: number; sales: number; revenueCop: number }>;
}

const DAY_MS = 86_400_000;
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: METRICS_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

export const dayKey = (at: Date): string => dayFormat.format(at);

/** Los `count` días que terminan `offset` días antes de hoy, del más antiguo al más reciente. */
const daysEnding = (now: Date, offset: number, count: number): string[] =>
  Array.from({ length: count }, (_, index) => dayKey(new Date(now.getTime() - (offset + count - 1 - index) * DAY_MS)));

/** Inicio (UTC) del periodo anterior: desde aquí se leen los datos. Bogotá no tiene horario de verano (UTC-5). */
export const readFrom = (range: MetricsRange, now: Date): Date => {
  const first = daysEnding(now, 0, DAYS_BY_RANGE[range] * 2)[0] ?? dayKey(now);
  return new Date(`${first}T00:00:00-05:00`);
};

const metric = (current: number, previous: number): components['schemas']['KpiMetric'] => ({
  current,
  previous,
  changePercentage: previous === 0 ? 0 : Math.round(((current - previous) / previous) * 1000) / 10,
});

const sum = <T>(days: readonly string[], source: ReadonlyMap<string, T>, pick: (value: T) => number): number =>
  days.reduce((total, day) => {
    const value = source.get(day);
    return value === undefined ? total : total + pick(value);
  }, 0);

export const buildSummary = (activity: DailyActivity, range: MetricsRange, now: Date): MetricsSummary => {
  const count = DAYS_BY_RANGE[range];
  const current = daysEnding(now, 0, count);
  const previous = daysEnding(now, count, count);
  const conversations = (days: string[]): number => sum(days, activity.conversations, (value) => value);
  const sales = (days: string[]): number => sum(days, activity.sales, (value) => value.count);
  const revenue = (days: string[]): number => sum(days, activity.sales, (value) => value.revenueCop);
  const average = (days: string[]): number => {
    const replies = sum(days, activity.replies, (value) => value.count);
    return replies === 0 ? 0 : Math.round(sum(days, activity.replies, (value) => value.totalSeconds) / replies);
  };

  return {
    kpis: {
      totalConversations: metric(conversations(current), conversations(previous)),
      closedSales: metric(sales(current), sales(previous)),
      totalRevenueCop: metric(revenue(current), revenue(previous)),
      avgResponseTimeSeconds: metric(average(current), average(previous)),
    },
    dailySeries: current.map((date) => ({
      date,
      conversations: activity.conversations.get(date) ?? 0,
      sales: activity.sales.get(date)?.count ?? 0,
      revenueCop: activity.sales.get(date)?.revenueCop ?? 0,
    })),
  };
};
