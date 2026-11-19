import { readFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { localPathFor } from './localFileStorage.js';

const wildcardParams = z.object({ '*': z.string() });

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
  ogg: 'audio/ogg',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  amr: 'audio/amr',
  mp4: 'video/mp4',
  '3gp': 'video/3gpp',
  webm: 'video/webm',
};

/**
 * Sirve los archivos del adaptador de disco (solo desarrollo; en producción los sirve el CDN del proveedor).
 * No es una operación del contrato: es infraestructura, como `/health`. La clave se valida con el mismo patrón
 * que usa el almacenamiento, así no se puede salir del directorio.
 */
export const registerLocalMediaRoute = (app: FastifyInstance, dir: string): void => {
  app.get('/media/*', async (request, reply) => {
    const params = wildcardParams.safeParse(request.params);
    const key = params.success ? params.data['*'] : '';
    // Las carpetas `rut` (documento tributario) y `media` (adjuntos de clientes) son privadas: nunca salen por esta ruta pública.
    // En producción se leen con una dirección temporal firmada del almacenamiento.
    const folder = key.split('/')[1];
    const path = folder === 'rut' || folder === 'media' ? null : localPathFor(dir, key);
    if (!path) {
      return reply.callNotFound();
    }
    try {
      const body = await readFile(path);
      const extension = key.slice(key.lastIndexOf('.') + 1);
      return reply
        .header('content-type', CONTENT_TYPES[extension] ?? 'application/octet-stream')
        // Los nombres no se repiten (id único por archivo): se puede cachear sin caducidad.
        .header('cache-control', 'public, max-age=31536000, immutable')
        .header('x-content-type-options', 'nosniff')
        .header('content-security-policy', "default-src 'none'")
        // El panel y la tienda viven en otro origen y deben poder mostrar la imagen.
        .header('cross-origin-resource-policy', 'cross-origin')
        .send(body);
    } catch {
      return reply.callNotFound();
    }
  });
};
