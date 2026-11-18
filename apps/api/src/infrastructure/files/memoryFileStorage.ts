import { isValidStorageKey, type FileStorage } from '../../shared/files/storage.js';

export interface MemoryFileStorage extends FileStorage {
  /** Pruebas: lo guardado, para comprobarlo sin disco. */
  get(key: string): { body: Buffer; contentType: string } | undefined;
  keys(): string[];
}

/** Adaptador en memoria para pruebas: sin disco ni red. */
export const createMemoryFileStorage = (publicBaseUrl = 'https://files.test'): MemoryFileStorage => {
  const files = new Map<string, { body: Buffer; contentType: string }>();
  const base = publicBaseUrl.replace(/\/+$/, '');
  return {
    publicBaseUrl: base,
    put: async (key, body, contentType) => {
      if (!isValidStorageKey(key)) {
        throw new Error('Clave de archivo no válida.');
      }
      files.set(key, { body, contentType });
    },
    remove: async (key) => {
      files.delete(key);
    },
    urlFor: (key) => `${base}/${key}`,
    get: (key) => files.get(key),
    keys: () => [...files.keys()],
  };
};
