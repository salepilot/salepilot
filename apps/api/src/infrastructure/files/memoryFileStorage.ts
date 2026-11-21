import { isValidStorageKey, isValidStoragePrefix, type FileStorage } from '../../shared/files/storage.js';

export interface MemoryFileStorage extends FileStorage {
  /** Pruebas: lo guardado, para comprobarlo sin disco. */
  get(key: string): { body: Buffer; contentType: string; modifiedAt: Date } | undefined;
  keys(): string[];
  /** Pruebas: cambia la fecha de un archivo (para probar la limpieza por antigüedad). */
  touch(key: string, modifiedAt: Date): void;
}

const DEFAULT_LIST_LIMIT = 1000;

/** Adaptador en memoria para pruebas: sin disco ni red. `now` permite controlar el reloj. */
export const createMemoryFileStorage = (publicBaseUrl = 'https://files.test', now: () => Date = () => new Date()): MemoryFileStorage => {
  const files = new Map<string, { body: Buffer; contentType: string; modifiedAt: Date }>();
  const base = publicBaseUrl.replace(/\/+$/, '');
  return {
    publicBaseUrl: base,
    put: async (key, body, contentType) => {
      if (!isValidStorageKey(key)) {
        throw new Error('Clave de archivo no válida.');
      }
      files.set(key, { body, contentType, modifiedAt: now() });
    },
    remove: async (key) => {
      files.delete(key);
    },
    urlFor: (key) => `${base}/${key}`,
    list: async (prefix, options) => {
      if (!isValidStoragePrefix(prefix)) {
        throw new Error('Prefijo de archivo no válido.');
      }
      const after = options?.cursor ?? '';
      const limit = options?.limit ?? DEFAULT_LIST_LIMIT;
      const matching = [...files.entries()]
        .filter(([key]) => key.startsWith(prefix) && key > after)
        .sort(([a], [b]) => (a < b ? -1 : 1));
      const items = matching.slice(0, limit).map(([key, file]) => ({ key, modifiedAt: file.modifiedAt }));
      const last = items.at(-1);
      return { items, next: matching.length > limit && last ? last.key : null };
    },
    presign: async (key, options) => `${base}/${key}?presigned=${options.method}&expires=${options.expiresSeconds}`,
    get: (key) => files.get(key),
    keys: () => [...files.keys()],
    touch: (key, modifiedAt) => {
      const file = files.get(key);
      if (file) {
        file.modifiedAt = modifiedAt;
      }
    },
  };
};
