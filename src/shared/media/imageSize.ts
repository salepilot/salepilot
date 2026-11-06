export interface ImageSize {
  width: number;
  height: number;
}

/**
 * Lee las dimensiones reales de un archivo de imagen antes de subirlo. El servidor también las devuelve al
 * guardar; esto evita que la vista previa use medidas de marcador de posición. En entornos sin
 * `createImageBitmap` (jsdom) devuelve `null` y quien llama conserva su respaldo.
 */
export const readImageSize = async (file: Blob): Promise<ImageSize | null> => {
  if (typeof createImageBitmap !== 'function') return null;
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
};
