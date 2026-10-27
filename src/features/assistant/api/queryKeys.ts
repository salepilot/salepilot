export const assistantKeys = {
  all: ['assistant'] as const,
  conversation: (id: string) => [...assistantKeys.all, 'conversation', id] as const,
  events: (id: string) => [...assistantKeys.all, 'events', id] as const,
};
