export const dashboardKeys = {
  all: ['dashboard'] as const,
  metrics: (range: string) => [...dashboardKeys.all, 'metrics', range] as const,
};
