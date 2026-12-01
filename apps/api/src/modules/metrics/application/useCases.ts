import { buildSummary, readFrom, type DailyActivity, type MetricsRange, type MetricsSummary } from '../domain/summary.js';

/** Lectura agregada de la actividad del negocio. Toda consulta lleva `tenantId`. */
export interface MetricsSource {
  daily(tenantId: string, from: Date, to: Date): Promise<DailyActivity>;
}

export interface MetricsDeps {
  source: MetricsSource;
  clock: { now(): Date };
}

export const getMetricsSummary = async (deps: MetricsDeps, tenantId: string, range: MetricsRange): Promise<MetricsSummary> => {
  const now = deps.clock.now();
  return buildSummary(await deps.source.daily(tenantId, readFrom(range, now), now), range, now);
};
