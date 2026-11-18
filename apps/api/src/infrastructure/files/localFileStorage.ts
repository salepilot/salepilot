import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { isValidStorageKey, isValidStoragePrefix, type FileStorage, type StoredObject } from '../../shared/files/storage.js';

const DEFAULT_LIST_LIMIT = 1000;

/**
 * Adaptador de disco: solo para desarrollo. En producción el disco de Railway es efímero y no se comparte
 * entre instancias; allí va el adaptador de R2 (la configuración lo exige al arrancar).
 */
export const createLocalFileStorage = (options: { dir: string; publicBaseUrl: string }): FileStorage => {
  const root = resolve(options.dir);
  const publicBaseUrl = options.publicBaseUrl.replace(/\/+$/, '');

  const pathFor = (key: string): string => {
    if (!isValidStorageKey(key)) {
      throw new Error('Clave de archivo no válida.');
    }
    const full = resolve(root, key);
    if (!full.startsWith(root + sep)) {
      throw new Error('Clave de archivo fuera del directorio.');
    }
    return full;
  };

  /** Recorre `{tenant}/{carpeta}/*` y devuelve las claves válidas con su fecha. Solo desarrollo: lee todo el árbol. */
  const walk = async (): Promise<StoredObject[]> => {
    const found: StoredObject[] = [];
    const tenants = await readdir(root).catch(() => []);
    for (const tenant of tenants) {
      for (const folder of await readdir(resolve(root, tenant)).catch(() => [])) {
        for (const file of await readdir(resolve(root, tenant, folder)).catch(() => [])) {
          const key = `${tenant}/${folder}/${file}`;
          if (isValidStorageKey(key)) {
            found.push({ key, modifiedAt: (await stat(resolve(root, key))).mtime });
          }
        }
      }
    }
    return found.sort((a, b) => (a.key < b.key ? -1 : 1));
  };

  return {
    publicBaseUrl,
    put: async (key, body) => {
      const full = pathFor(key);
      await mkdir(dirname(full), { recursive: true });
      await writeFile(full, body, { flag: 'wx' });
    },
    remove: async (key) => {
      await rm(pathFor(key), { force: true });
    },
    urlFor: (key) => `${publicBaseUrl}/${key}`,
    list: async (prefix, listOptions) => {
      if (!isValidStoragePrefix(prefix)) {
        throw new Error('Prefijo de archivo no válido.');
      }
      const after = listOptions?.cursor ?? '';
      const limit = listOptions?.limit ?? DEFAULT_LIST_LIMIT;
      const matching = (await walk()).filter((item) => item.key.startsWith(prefix) && item.key > after);
      const items = matching.slice(0, limit);
      const last = items.at(-1);
      return { items, next: matching.length > limit && last ? last.key : null };
    },
    presign: async (key, presignOptions) => {
      pathFor(key);
      if (presignOptions.method === 'PUT') {
        throw new Error('El almacenamiento en disco no admite subida directa.');
      }
      // En desarrollo no hay bucket privado: la ruta `/media` ya sirve el archivo.
      return `${publicBaseUrl}/${key}`;
    },
  };
};

/** Resuelve una clave pública a su ruta en disco, o `null` si no es una clave válida. Lo usa la ruta `/media`. */
export const localPathFor = (dir: string, key: string): string | null => {
  if (!isValidStorageKey(key)) {
    return null;
  }
  const root = resolve(dir);
  const full = resolve(root, key);
  return full.startsWith(root + sep) ? full : null;
};
