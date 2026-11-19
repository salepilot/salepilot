import { newId } from '../../shared/ids.js';
import type { FileStorage } from '../../shared/files/storage.js';
import { processImage } from './imageProcessor.js';

export interface UploadedImage {
  url: string;
  width: number;
  height: number;
}

export interface ImageUploader {
  /** Procesa y guarda la imagen bajo `{tenantId}/{folder}/`. `folder` es un nombre fijo del módulo, nunca del cliente. */
  upload(tenantId: string, folder: string, bytes: Buffer): Promise<UploadedImage>;
  /** `true` si la URL es de un archivo de este almacenamiento (se reconoce por el prefijo público). */
  isOwnUrl(url: string): boolean;
}

/** Une el procesador de imágenes con el puerto de archivos. Lo reutilizará cualquier módulo que reciba imágenes. */
export const createImageUploader = (storage: FileStorage): ImageUploader => ({
  upload: async (tenantId, folder, bytes) => {
    const image = await processImage(bytes);
    const key = `${tenantId}/${folder}/${newId('img')}.${image.extension}`;
    await storage.put(key, image.body, image.contentType);
    return { url: storage.urlFor(key), width: image.width, height: image.height };
  },
  isOwnUrl: (url) => url.startsWith(`${storage.publicBaseUrl}/`),
});
