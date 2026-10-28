export const botKeys = {
  all: ['bot'] as const,
  config: () => [...botKeys.all, 'config'] as const,
  channels: () => [...botKeys.all, 'channels'] as const,
};
