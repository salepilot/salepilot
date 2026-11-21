/** Colores de la gráfica tomados de los tokens de tema (siguen el modo oscuro). */
export const CHART_COLORS = {
  sales: 'var(--color-primary)',
  conversations: 'var(--color-success)',
  grid: 'var(--color-border-subtle)',
  axis: 'var(--color-text-muted)',
} as const;

export const CHART_GRADIENT_IDS = { sales: 'dashboard-sales-fill', conversations: 'dashboard-conversations-fill' } as const;

export const GRID_DASH = '3 3';

/** Vista del panel de rendimiento: gráfica o tabla (se guarda en la dirección). */
export const CHART_VIEW_PARAM = 'chart';
export const CHART_VIEWS = ['chart', 'table'] as const;
export type ChartView = (typeof CHART_VIEWS)[number];

export const parseChartView = (value: string | null | undefined): ChartView =>
  CHART_VIEWS.find((view) => view === value) ?? 'chart';

/** Altura máxima de la tabla alternativa; el desplazamiento lo gestiona la propia `Table`. */
export const CHART_TABLE_CONTAINER_CLASS = 'max-h-80 overflow-y-auto';
