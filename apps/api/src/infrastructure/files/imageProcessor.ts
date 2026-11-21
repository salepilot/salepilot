import sharp from 'sharp';
import { AppError, invalidFile } from '../../shared/errors.js';

/** PROPUESTA (ajustable): tamaño máximo del archivo que se acepta (2 MB, decisión de la apariencia de la tienda). */
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
/** PROPUESTA (ajustable): lado mayor al guardar; acota el almacenamiento y el ancho de banda. */
const MAX_SIDE_PX = 2400;
/** Evita «bombas de descompresión»: un archivo pequeño que se expande a miles de millones de píxeles. */
const MAX_INPUT_PIXELS = 40_000_000;

export interface ProcessedImage {
  body: Buffer;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  extension: 'jpg' | 'png' | 'webp';
  width: number;
  height: number;
}

/**
 * Valida el formato REAL del archivo (no el nombre ni el tipo que declara el cliente): solo JPG, PNG o WebP.
 * Corrige la orientación, elimina los metadatos (EXIF, ubicación) y reduce las imágenes muy grandes.
 * Volver a codificar también descarta cualquier contenido ajeno a la imagen dentro del archivo.
 */
export const processImage = async (input: Buffer): Promise<ProcessedImage> => {
  if (input.length === 0 || input.length > IMAGE_MAX_BYTES) {
    throw invalidFile('La imagen debe pesar máximo 2 MB.');
  }
  try {
    const base = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' });
    const meta = await base.metadata();
    const pipeline = base.rotate().resize({ width: MAX_SIDE_PX, height: MAX_SIDE_PX, fit: 'inside', withoutEnlargement: true });

    // `rotate()` sin metadatos de salida quita EXIF; no se llama a `withMetadata()` a propósito.
    let target: { extension: ProcessedImage['extension']; contentType: ProcessedImage['contentType'] };
    let encoded: Buffer;
    if (meta.format === 'jpeg') {
      target = { extension: 'jpg', contentType: 'image/jpeg' };
      encoded = await pipeline.jpeg({ quality: 85, mozjpeg: true }).toBuffer();
    } else if (meta.format === 'png') {
      target = { extension: 'png', contentType: 'image/png' };
      encoded = await pipeline.png().toBuffer();
    } else if (meta.format === 'webp') {
      target = { extension: 'webp', contentType: 'image/webp' };
      encoded = await pipeline.webp({ quality: 85 }).toBuffer();
    } else {
      throw invalidFile('Sube una imagen JPG, PNG o WebP.');
    }
    const out = await sharp(encoded).metadata();
    if (!out.width || !out.height) {
      throw invalidFile('No pudimos leer la imagen.');
    }
    return { body: encoded, ...target, width: out.width, height: out.height };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw invalidFile('No pudimos leer la imagen. Sube un archivo JPG, PNG o WebP válido.');
  }
};
