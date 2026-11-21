import type { JsonResponse } from '../../../http/contract/routeKit.js';
import { validationFailed } from '../../../shared/errors.js';
import type { Clock } from '../../auth/application/ports.js';
import {
  addDays,
  bogotaDayOf,
  CP_METRICS_POLICY,
  daysBetween,
  eachDay,
  windowOfDays,
  type CpTenantStatus,
  type DailyCount,
  type MetricsFilter,
} from '../domain/metrics.js';
import type { CpHealthProbe, CpMetricsStore } from './ports.js';

export interface CpMetricsDeps {
  metrics: CpMetricsStore;
  health: CpHealthProbe;
  clock: Clock;
}

export interface OverviewInput {
  from: string;
  to: string;
  tenantId: string | null;
  status: CpTenantStatus | null;
}

export type CpMetricsOverviewView = JsonResponse<'cpMetricsOverview', 200>;

/** Rango pedido: `from <= to`, sin días futuros y de máximo `maxRangeDays` días. 422 con el campo que falla. */
export const assertValidRange = (input: Pick<OverviewInput, 'from' | 'to'>, now: Date): void => {
  const today = bogotaDayOf(now);
  if (input.from > input.to) {
    throw validationFailed([{ field: 'from', error: 'La fecha inicial no puede ser posterior a la final.' }]);
  }
  if (input.to > today) {
    throw validationFailed([{ field: 'to', error: 'La fecha final no puede estar en el futuro.' }]);
  }
  if (daysBetween(input.from, input.to) + 1 > CP_METRICS_POLICY.maxRangeDays) {
    throw validationFailed([
      { field: 'from', error: `El rango no puede superar ${CP_METRICS_POLICY.maxRangeDays} días.` },
    ]);
  }
};

const byDate = (rows: readonly DailyCount[]): Map<string, number> => new Map(rows.map((row) => [row.date, row.count]));

const roundRate = (value: number): number => Math.round(value * 10_000) / 10_000;

/**
 * KPIs globales y serie diaria de un rango. Las tarjetas y las gráficas salen de los mismos conteos: `usage.messages` es
 * la suma de la serie, y los usuarios activos diarios son los del último día del rango.
 */
export const getMetricsOverview = async (deps: CpMetricsDeps, input: OverviewInput): Promise<CpMetricsOverviewView> => {
  assertValidRange(input, deps.clock.now());
  const filter: MetricsFilter = { tenantId: input.tenantId, status: input.status };
  const range = windowOfDays(input.from, input.to);
  const length = daysBetween(input.from, input.to) + 1;
  const monthly = windowOfDays(addDays(input.to, 1 - CP_METRICS_POLICY.monthlyWindowDays), input.to);
  const previous = windowOfDays(addDays(input.from, -length), addDays(input.from, -1));

  const [active, signups, messages, orders, monthlyActive, retention, tenants, health] = await Promise.all([
    deps.metrics.activeUsersByDay(range, filter),
    deps.metrics.signupsByDay(range, filter),
    deps.metrics.messagesByDay(range, filter),
    deps.metrics.ordersCount(range, filter),
    deps.metrics.distinctActiveUsers(monthly, filter),
    deps.metrics.retainedUsers(previous, range, filter),
    deps.metrics.tenantCounts(filter),
    deps.health.check(),
  ]);

  const activeByDay = byDate(active);
  const signupsByDay = byDate(signups);
  const messagesByDay = byDate(messages);
  const series = eachDay(input.from, input.to).map((date) => ({
    date,
    activeUsers: activeByDay.get(date) ?? 0,
    signups: signupsByDay.get(date) ?? 0,
    messages: messagesByDay.get(date) ?? 0,
  }));
  const dailyActiveUsers = series[series.length - 1]?.activeUsers ?? 0;

  return {
    range: { from: input.from, to: input.to },
    kpis: {
      dailyActiveUsers,
      // Un día cabe en la ventana mensual: la mensual nunca baja de la diaria aunque la lectura sea concurrente.
      monthlyActiveUsers: Math.max(monthlyActive, dailyActiveUsers),
      newSignups: series.reduce((sum, point) => sum + point.signups, 0),
      retentionRate: retention.base === 0 ? 0 : roundRate(Math.min(1, retention.retained / retention.base)),
      activeTenants: tenants.active + tenants.trial,
      suspendedTenants: tenants.suspended,
      usage: { messages: series.reduce((sum, point) => sum + point.messages, 0), orders },
    },
    series,
    health,
  };
};
