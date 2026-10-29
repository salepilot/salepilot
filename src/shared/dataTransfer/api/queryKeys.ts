export const dataTransferKeys = {
  all: ['data-transfer'] as const,
  exportJob: (id: string) => [...dataTransferKeys.all, 'export', id] as const,
  importJob: (id: string) => [...dataTransferKeys.all, 'import', id] as const,
};
