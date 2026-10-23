export const dashboardKeys = {
  all: ['dashboard'] as const,
  metrics: (range: string = 'last_30_days') => [...dashboardKeys.all, 'metrics', range] as const,
};
