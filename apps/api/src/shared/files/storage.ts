/**
 * Puerto de almacenamiento de archivos. El API no guarda binarios en la base ni en su disco en producción:
 * cada proveedor (disco local en desarrollo, memoria en pruebas, R2 o cualquier S3) es un adaptador que se elige
 * por configuración en `compose.ts`. Cambiar de proveedor no toca ningún módulo.
 *
 * La clave siempre empieza por `{tenantId}/`, así un negocio nunca comparte prefijo con otro.
 */
export interface StoredObject {
  key: string;
  modifiedAt: Date;
}

export interface ObjectPage {
  items: StoredObject[];
  /** Valor opaco para pedir la página siguiente; `null` si no hay más. */
  next: string | null;
}

export interface PresignOptions {
  method: 'GET' | 'PUT';
  expiresSeconds: number;
  /** Solo `PUT`: el tipo de contenido queda firmado; quien sube debe enviar el mismo. */
  contentType?: string;
}

export interface FileStorage {
  /** Guarda el archivo bajo la clave. Una clave nueva por archivo: nunca se sobrescribe. */
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Borra el archivo; no falla si ya no existe. */
  remove(key: string): Promise<void>;
  /** URL pública con la que el panel y la tienda muestran el archivo (el CDN, si lo hay). */
  urlFor(key: string): string;
  /** Prefijo común de las URL públicas; sirve para reconocer los archivos propios. */
  readonly publicBaseUrl: string;
  /** Lista por prefijo, en orden de clave y paginada. `limit` es un tope, no una garantía. */
  list(prefix: string, options?: { cursor?: string; limit?: number }): Promise<ObjectPage>;
  /**
   * URL temporal firmada para leer (archivos privados) o subir directo al bucket sin pasar por el API.
   * Los adaptadores que no pueden firmar (disco) lanzan un error claro.
   */
  presign(key: string, options: PresignOptions): Promise<string>;
}

/** Clave válida: `{tenantId}/{carpeta}/{archivo}.{ext}`, sin `..` ni separadores raros. */
export const STORAGE_KEY_PATTERN = /^[A-Za-z0-9_-]+\/[a-z0-9-]+\/[A-Za-z0-9_-]+\.(jpg|png|webp|pdf|ogg|mp3|m4a|aac|amr|mp4|3gp|webm)$/;

export const isValidStorageKey = (key: string): boolean => STORAGE_KEY_PATTERN.test(key);

/** Prefijo de listado válido: vacío, o segmentos de clave terminados en `/`. */
export const isValidStoragePrefix = (prefix: string): boolean => prefix === '' || /^[A-Za-z0-9_-]+(\/[a-z0-9-]+)?\/$/.test(prefix);
