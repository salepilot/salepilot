/** Colores de la gráfica tomados de los tokens de tema (siguen el modo oscuro). */
export const CHART_COLORS = {
  sales: 'var(--color-primary)',
  conversations: 'var(--color-success)',
  grid: 'var(--color-border-subtle)',
  axis: 'var(--color-text-muted)',
} as const;

export const CHART_GRADIENT_IDS = { sales: 'dashboard-sales-fill', conversations: 'dashboard-conversations-fill' } as const;

export const GRID_DASH = '3 3';
