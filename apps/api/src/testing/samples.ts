import { randomBytes } from 'node:crypto';
import sharp from 'sharp';

/** Archivos de ejemplo para las pruebas de subida. Todo se genera aquí: ningún binario en el repositorio. */

const flat = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: '#336699' } });

export const samplePng = (width = 40, height = 30): Promise<Buffer> => flat(width, height).png().toBuffer();
export const sampleJpeg = (width = 40, height = 30): Promise<Buffer> => flat(width, height).jpeg().toBuffer();
export const sampleWebp = (width = 40, height = 30): Promise<Buffer> => flat(width, height).webp().toBuffer();

/** JPEG con metadatos EXIF (autoría): el servidor debe descartarlos al guardar. */
export const jpegWithExif = (): Promise<Buffer> => flat(40, 30).jpeg().withExif({ IFD0: { Copyright: 'Copyright de prueba' } }).toBuffer();

/** PNG de ruido (no se comprime): pesa más de 2 MB. */
export const oversizedPng = (): Promise<Buffer> =>
  sharp(randomBytes(1300 * 1300 * 3), { raw: { width: 1300, height: 1300, channels: 3 } }).png({ compressionLevel: 0 }).toBuffer();

export const SVG_BYTES = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>');
export const GIF_BYTES = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'latin1');
export const TEXT_BYTES = Buffer.from('esto no es una imagen ni un documento');
export const EXE_BYTES = Buffer.concat([Buffer.from('MZ'), randomBytes(64)]);

/** PDF mínimo (solo importan los primeros bytes: el servidor reconoce el tipo por la firma). */
export const pdfBytes = (extra = 0): Buffer => Buffer.concat([Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n'), Buffer.alloc(extra, 0x20)]);
