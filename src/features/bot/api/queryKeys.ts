import type { BotMetricsRange } from './useBotMetrics';

export const botKeys = {
  all: ['bot'] as const,
  config: () => [...botKeys.all, 'config'] as const,
  draft: () => [...botKeys.all, 'config', 'draft'] as const,
  versions: () => [...botKeys.all, 'config', 'versions'] as const,
  guidance: () => [...botKeys.all, 'config', 'guidance'] as const,
  channels: () => [...botKeys.all, 'channels'] as const,
  status: () => [...botKeys.all, 'status'] as const,
  metrics: (range: BotMetricsRange) => [...botKeys.all, 'metrics', range] as const,
};
