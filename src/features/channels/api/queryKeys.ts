export const channelKeys = {
  all: ['channels'] as const,
  channels: () => [...channelKeys.all, 'list'] as const,
  channel: (id: string) => [...channelKeys.all, 'detail', id] as const,
  integrations: () => ['integrations', 'list'] as const,
  integration: (id: string) => ['integrations', 'detail', id] as const,
};
