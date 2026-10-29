import type { TranslationKey } from '@/shared/i18n/types';
import { panelPath } from '@/shared/navigation';

export const RANGE_PARAM = 'range';
export const DASHBOARD_RANGES = ['7d', '30d', '90d'] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];
export const DEFAULT_RANGE: DashboardRange = '7d';

export const parseRange = (value: string | null): DashboardRange =>
  DASHBOARD_RANGES.find((range) => range === value) ?? DEFAULT_RANGE;

export const RANGE_LABEL: Record<DashboardRange, TranslationKey> = {
  '7d': 'dashboard.range.last7Days',
  '30d': 'dashboard.range.last30Days',
  '90d': 'dashboard.range.last90Days',
};

/** Mensaje técnico interno (la UI usa el catálogo i18n). */
export const EMPTY_METRICS_ERROR = 'Respuesta vacía del servidor (métricas)';

/** Rutas internas (identificadores, no texto visible). */
export const CHANNELS_PATH = panelPath.channels();

/** Métrica de consumo que resume el panel. */
export const USAGE_METRIC_KEY = 'messages_month';
