/**
 * Puerto de almacenamiento de archivos. El API no guarda binarios en la base ni en su disco en producción:
 * cada proveedor (disco local en desarrollo, memoria en pruebas, S3 o R2 después) es un adaptador que se elige
 * por configuración en `compose.ts`. Cambiar de proveedor no toca ningún módulo.
 *
 * La clave siempre empieza por `{tenantId}/`, así un negocio nunca comparte prefijo con otro.
 */
export interface FileStorage {
  /** Guarda el archivo bajo la clave. Una clave nueva por archivo: nunca se sobrescribe. */
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Borra el archivo; no falla si ya no existe. */
  remove(key: string): Promise<void>;
  /** URL pública con la que el panel y la tienda muestran el archivo (el CDN, si lo hay). */
  urlFor(key: string): string;
  /** Prefijo común de las URL públicas; sirve para reconocer los archivos propios. */
  readonly publicBaseUrl: string;
}

/** Clave válida: `{tenantId}/{carpeta}/{archivo}.{ext}`, sin `..` ni separadores raros. */
export const STORAGE_KEY_PATTERN = /^[A-Za-z0-9_-]+\/[a-z0-9-]+\/[A-Za-z0-9_-]+\.(jpg|png|webp)$/;

export const isValidStorageKey = (key: string): boolean => STORAGE_KEY_PATTERN.test(key);
