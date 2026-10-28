/* eslint-disable i18next/no-literal-string -- React Query keys are technical identifiers, not UI copy. */
import type { CatalogProductFilters } from './catalog.types';

export const catalogKeys = {
  all: ['catalog'] as const,
  lists: () => [...catalogKeys.all, 'products'] as const,
  list: (filters: CatalogProductFilters) => [...catalogKeys.lists(), filters] as const,
  taxonomy: () => [...catalogKeys.all, 'taxonomy'] as const,
};
