import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { isValidStorageKey, type FileStorage } from '../../shared/files/storage.js';

/**
 * Adaptador de disco: solo para desarrollo. En producción el disco de Railway es efímero y no se comparte
 * entre instancias; allí va un adaptador de S3 o R2 (la configuración lo rechaza al arrancar).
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
