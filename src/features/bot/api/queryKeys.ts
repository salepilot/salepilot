import type { BotMetricsRange } from './useBotMetrics';

export const botKeys = {
  all: ['bot'] as const,
  config: () => [...botKeys.all, 'config'] as const,
  channels: () => [...botKeys.all, 'channels'] as const,
  status: () => [...botKeys.all, 'status'] as const,
  metrics: (range: BotMetricsRange) => [...botKeys.all, 'metrics', range] as const,
};
