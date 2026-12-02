import { IMAGE_EDIT_LIMITS } from './imageEditor.constants';

/** Un color se guarda como un entero 0xRRGGBB para que la edición siga comparándose por valor. */
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
const MAX_CHANNEL = 255;
const CHANNELS = 4;
const OPAQUE_MIN = 128;
const CORNER_SAMPLE = 8;

export const packColor = (red: number, green: number, blue: number): number => (red << RED_SHIFT) | (green << GREEN_SHIFT) | blue;

export const colorToCss = (color: number): string =>
  `rgb(${(color >> RED_SHIFT) & MAX_CHANNEL} ${(color >> GREEN_SHIFT) & MAX_CHANNEL} ${color & MAX_CHANNEL})`;

/** Color del fondo según las cuatro esquinas de la foto. `null` si la foto ya es transparente o no se puede leer. */
export const sampleCornerColor = (image: HTMLImageElement): number | null => {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = CORNER_SAMPLE;
    canvas.height = CORNER_SAMPLE;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0, CORNER_SAMPLE, CORNER_SAMPLE);
    const last = CORNER_SAMPLE - 1;
    const corners: [number, number][] = [
      [0, 0],
      [last, 0],
      [0, last],
      [last, last],
    ];
    let red = 0;
    let green = 0;
    let blue = 0;
    let count = 0;
    for (const [x, y] of corners) {
      const pixel = context.getImageData(x, y, 1, 1).data;
      if ((pixel[3] ?? 0) < OPAQUE_MIN) continue;
      red += pixel[0] ?? 0;
      green += pixel[1] ?? 0;
      blue += pixel[2] ?? 0;
      count += 1;
    }
    return count === 0 ? null : packColor(Math.round(red / count), Math.round(green / count), Math.round(blue / count));
  } catch {
    return null;
  }
};

/** Color de un punto del lienzo (0–1 en cada eje), o `null` si ahí no hay imagen o el lienzo no se puede leer. */
export const sampleCanvasColor = (canvas: HTMLCanvasElement, fractionX: number, fractionY: number): number | null => {
  try {
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(fractionX * canvas.width)));
    const y = Math.min(canvas.height - 1, Math.max(0, Math.floor(fractionY * canvas.height)));
    const pixel = context.getImageData(x, y, 1, 1).data;
    if ((pixel[3] ?? 0) < OPAQUE_MIN) return null;
    return packColor(pixel[0] ?? 0, pixel[1] ?? 0, pixel[2] ?? 0);
  } catch {
    return null;
  }
};

/**
 * Hace transparente el fondo liso que toca el borde del lienzo. Solo se quita lo que está conectado con el borde y
 * se parece al color del fondo, así el blanco de dentro de un logo se conserva. El contorno se suaviza.
 * `tolerance` va de 1 a 100 y se traduce en una distancia máxima de color.
 */
export const removeBackground = (data: ImageData, key: number, tolerance: number): void => {
  const { width, height } = data;
  const pixels = data.data;
  const maxDistance = (tolerance / IMAGE_EDIT_LIMITS.bgToleranceMax) * IMAGE_EDIT_LIMITS.bgMaxDistance;
  const keyRed = (key >> RED_SHIFT) & MAX_CHANNEL;
  const keyGreen = (key >> GREEN_SHIFT) & MAX_CHANNEL;
  const keyBlue = key & MAX_CHANNEL;

  const distanceAt = (index: number): number => {
    const dr = (pixels[index] ?? 0) - keyRed;
    const dg = (pixels[index + 1] ?? 0) - keyGreen;
    const db = (pixels[index + 2] ?? 0) - keyBlue;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };
  /** Lo que ya es transparente deja pasar la búsqueda (por ejemplo, el margen de un logo reducido). */
  const isBackground = (pixel: number): boolean => {
    const index = pixel * CHANNELS;
    return (pixels[index + 3] ?? 0) < OPAQUE_MIN || distanceAt(index) <= maxDistance;
  };

  const removed = new Uint8Array(width * height);
  const stack: number[] = [];
  const push = (pixel: number) => {
    if (removed[pixel] === 1 || !isBackground(pixel)) return;
    removed[pixel] = 1;
    stack.push(pixel);
  };
  for (let x = 0; x < width; x += 1) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    push(y * width);
    push(y * width + width - 1);
  }
  while (stack.length > 0) {
    const pixel = stack.pop() ?? 0;
    const x = pixel % width;
    if (x > 0) push(pixel - 1);
    if (x < width - 1) push(pixel + 1);
    if (pixel >= width) push(pixel - width);
    if (pixel < width * (height - 1)) push(pixel + width);
  }

  const feather = maxDistance * IMAGE_EDIT_LIMITS.bgFeather;
  for (let pixel = 0; pixel < removed.length; pixel += 1) {
    const index = pixel * CHANNELS;
    if (removed[pixel] === 1) {
      pixels[index + 3] = 0;
      continue;
    }
    // Contorno: los puntos junto al fondo que casi se parecen a él quedan semitransparentes.
    const x = pixel % width;
    const touchesBackground =
      (x > 0 && removed[pixel - 1] === 1) ||
      (x < width - 1 && removed[pixel + 1] === 1) ||
      (pixel >= width && removed[pixel - width] === 1) ||
      (pixel < width * (height - 1) && removed[pixel + width] === 1);
    if (!touchesBackground || feather <= 0) continue;
    const distance = distanceAt(index);
    if (distance >= maxDistance + feather) continue;
    pixels[index + 3] = Math.round(((pixels[index + 3] ?? MAX_CHANNEL) * Math.max(0, distance - maxDistance)) / feather);
  }
};
