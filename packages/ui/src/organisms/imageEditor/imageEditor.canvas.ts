import { removeBackground } from './imageEditor.background';
import { IMAGE_EDIT_LIMITS, IMAGE_EDIT_OUTPUT } from './imageEditor.constants';
import { coverScale, toneFilter, type ImageEdit, type Size } from './imageEditor.model';

const HALF = 2;
/** Valor de `context.filter` que no aplica ningún filtro. */
const NO_FILTER = 'none';
const DEGREES_TO_RADIANS = Math.PI / 180;

/** Dibuja la foto editada en un lienzo del tamaño del marco; lo usan la vista previa y el archivo final. */
export const drawEdit = (canvas: HTMLCanvasElement, image: HTMLImageElement, edit: ImageEdit, frame: Size): void => {
  canvas.width = frame.width;
  canvas.height = frame.height;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, frame.width, frame.height);
  const source: Size = { width: image.naturalWidth, height: image.naturalHeight };
  const scale = coverScale(source, edit.rotation, frame) * edit.zoom;
  const keyed = edit.bgTolerance > 0 && edit.bgColor !== null;
  context.save();
  // Con fondo transparente el tono se aplica después: el color del fondo se compara tal como está en la foto.
  context.filter = keyed ? NO_FILTER : toneFilter(edit);
  context.translate(frame.width / HALF + edit.panX * frame.width, frame.height / HALF + edit.panY * frame.height);
  context.rotate(edit.rotation * DEGREES_TO_RADIANS);
  context.scale(edit.flipX ? -scale : scale, scale);
  context.drawImage(image, -source.width / HALF, -source.height / HALF);
  context.restore();
  if (keyed && edit.bgColor !== null) applyTransparentBackground(canvas, context, edit);
};

/** Quita el fondo liso y, si hace falta, aplica brillo y contraste sobre el resultado. Un lienzo ilegible se deja como está. */
const applyTransparentBackground = (canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, edit: ImageEdit): void => {
  if (edit.bgColor === null) return;
  try {
    const data = context.getImageData(0, 0, canvas.width, canvas.height);
    removeBackground(data, edit.bgColor, edit.bgTolerance);
    context.putImageData(data, 0, 0);
    const isNeutralTone = edit.brightness === IMAGE_EDIT_LIMITS.toneDefault && edit.contrast === IMAGE_EDIT_LIMITS.toneDefault;
    if (isNeutralTone) return;
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d')?.drawImage(canvas, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.filter = toneFilter(edit);
    context.drawImage(copy, 0, 0);
    context.filter = NO_FILTER;
  } catch {
    // Lienzo contaminado por una foto de otro origen: se muestra sin quitar el fondo.
  }
};

/**
 * Un lienzo «contaminado» (foto de otro origen sin CORS) lanza `SecurityError` al exportar: se trata como que el
 * navegador no pudo codificar, no como una excepción sin capturar.
 */
const toBlob = (canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> =>
  new Promise((resolve) => {
    try {
      canvas.toBlob(resolve, IMAGE_EDIT_OUTPUT.mimeType, quality);
    } catch {
      resolve(null);
    }
  });

/** Safari no codifica WebP y entrega PNG: el archivo lleva el tipo real del contenido, no el pedido. */
const outputFormat = (blob: Blob): { mimeType: string; extension: string } =>
  IMAGE_EDIT_OUTPUT.fallbacks.find((format) => format.mimeType === blob.type) ?? IMAGE_EDIT_OUTPUT;

/**
 * Genera el archivo final. Prueba calidades de mayor a menor hasta que cabe en `maxBytes`; si ninguna cabe,
 * reduce el tamaño y repite. Devuelve `null` si el navegador no pudo codificar la imagen o no hay forma de que quepa.
 */
export const renderEditedFile = async (
  image: HTMLImageElement,
  edit: ImageEdit,
  frame: Size,
  baseName: string,
  maxBytes: number,
): Promise<File | null> => {
  const canvas = document.createElement('canvas');
  for (let shrink = 0; shrink <= IMAGE_EDIT_OUTPUT.maxShrinks; shrink += 1) {
    const factor = IMAGE_EDIT_OUTPUT.shrinkFactor ** shrink;
    const size: Size = { width: Math.max(1, Math.round(frame.width * factor)), height: Math.max(1, Math.round(frame.height * factor)) };
    drawEdit(canvas, image, edit, size);
    for (const quality of IMAGE_EDIT_OUTPUT.qualities) {
      const blob = await toBlob(canvas, quality);
      if (!blob) return null;
      if (blob.size > 0 && blob.size <= maxBytes) {
        const format = outputFormat(blob);
        return new File([blob], `${baseName}.${format.extension}`, { type: format.mimeType });
      }
    }
  }
  return null;
};
