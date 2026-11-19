/**
 * Archivos que llegan del cliente por un canal (fotos, notas de voz, videos, PDF). El tipo sale de los primeros bytes, nunca del
 * nombre ni del tipo que declara el proveedor: solo se conserva lo que se puede mostrar sin riesgo (sin SVG, HTML ni ejecutables).
 */

/** PROPUESTA (ajustable): tope de un archivo entrante. WhatsApp admite hasta 16 MB en audio y video; es también el tope de este servidor. */
export const INBOUND_MEDIA_MAX_BYTES = 16 * 1024 * 1024;

export type MediaKind = 'image' | 'audio' | 'video' | 'document';

export interface DetectedMedia {
  kind: MediaKind;
  /** Extensión de la clave de almacenamiento (ver `STORAGE_KEY_PATTERN`). */
  extension: 'jpg' | 'png' | 'webp' | 'pdf' | 'ogg' | 'mp3' | 'm4a' | 'aac' | 'amr' | 'mp4' | '3gp' | 'webm';
  contentType: string;
}

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0): boolean =>
  bytes.length >= offset + signature.length && signature.every((value, index) => bytes[offset + index] === value);

const asciiAt = (bytes: Uint8Array, offset: number, length: number): string =>
  Array.from(bytes.subarray(offset, offset + length), (value) => String.fromCharCode(value)).join('');

/** Tipo real del archivo por su firma; `null` si no es uno de los admitidos. */
export const detectInboundMedia = (bytes: Uint8Array): DetectedMedia | null => {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { kind: 'image', extension: 'jpg', contentType: 'image/jpeg' };
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { kind: 'image', extension: 'png', contentType: 'image/png' };
  if (asciiAt(bytes, 0, 4) === 'RIFF' && asciiAt(bytes, 8, 4) === 'WEBP') return { kind: 'image', extension: 'webp', contentType: 'image/webp' };
  if (asciiAt(bytes, 0, 5) === '%PDF-') return { kind: 'document', extension: 'pdf', contentType: 'application/pdf' };
  if (asciiAt(bytes, 0, 4) === 'OggS') return { kind: 'audio', extension: 'ogg', contentType: 'audio/ogg' };
  if (asciiAt(bytes, 0, 6) === '#!AMR\n') return { kind: 'audio', extension: 'amr', contentType: 'audio/amr' };
  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return { kind: 'video', extension: 'webm', contentType: 'video/webm' };
  if (asciiAt(bytes, 4, 4) === 'ftyp') {
    const brand = asciiAt(bytes, 8, 4);
    if (brand === 'M4A ' || brand === 'M4B ') return { kind: 'audio', extension: 'm4a', contentType: 'audio/mp4' };
    if (brand.startsWith('3gp') || brand.startsWith('3g2')) return { kind: 'video', extension: '3gp', contentType: 'video/3gpp' };
    return { kind: 'video', extension: 'mp4', contentType: 'video/mp4' };
  }
  if (asciiAt(bytes, 0, 3) === 'ID3') return { kind: 'audio', extension: 'mp3', contentType: 'audio/mpeg' };
  if (bytes.length >= 2 && bytes[0] === 0xff) {
    const second = bytes[1] ?? 0;
    // ADTS (AAC): 0xFFF1 y 0xFFF9; MPEG de audio (MP3): sincronía de 11 bits con la capa III.
    if (second === 0xf1 || second === 0xf9) return { kind: 'audio', extension: 'aac', contentType: 'audio/aac' };
    if ((second & 0xe0) === 0xe0 && (second & 0x06) === 0x02) return { kind: 'audio', extension: 'mp3', contentType: 'audio/mpeg' };
  }
  return null;
};
