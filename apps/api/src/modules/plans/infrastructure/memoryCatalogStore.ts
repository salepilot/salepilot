import type { CatalogStore, StoredCatalog } from '../application/ports.js';

/** Almacén en memoria del catálogo, para pruebas unitarias sin base de datos. Misma regla de versión que el de Mongo. */
export const createMemoryCatalogStore = (initial: StoredCatalog | null = null): CatalogStore => {
  let current = initial;
  return {
    load: async () => current,
    save: async (config, meta, expectedVersion) => {
      if ((current?.version ?? 0) !== expectedVersion) {
        return null;
      }
      current = { config, version: expectedVersion + 1, updatedAt: meta.updatedAt, updatedByRole: meta.updatedByRole };
      return current;
    },
  };
};
