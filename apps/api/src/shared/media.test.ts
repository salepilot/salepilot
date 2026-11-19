import { describe, expect, it } from 'vitest';
import { detectInboundMedia } from './media.js';

const bytes = (...values: number[]): Uint8Array => Uint8Array.from([...values, ...new Array<number>(32).fill(0)]);
const ascii = (text: string, at = 0): Uint8Array => {
  const out = new Uint8Array(64);
  out.set(Buffer.from(text, 'latin1'), at);
  return out;
};

describe('tipo de un archivo entrante por sus primeros bytes', () => {
  it('reconoce imágenes, PDF, audio y video admitidos', () => {
    expect(detectInboundMedia(bytes(0xff, 0xd8, 0xff, 0xe0))).toMatchObject({ kind: 'image', extension: 'jpg', contentType: 'image/jpeg' });
    expect(detectInboundMedia(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toMatchObject({ kind: 'image', extension: 'png' });
    const webp = ascii('RIFF');
    webp.set(Buffer.from('WEBP', 'latin1'), 8);
    expect(detectInboundMedia(webp)).toMatchObject({ kind: 'image', extension: 'webp' });
    expect(detectInboundMedia(ascii('%PDF-1.7'))).toMatchObject({ kind: 'document', extension: 'pdf', contentType: 'application/pdf' });
    expect(detectInboundMedia(ascii('OggS'))).toMatchObject({ kind: 'audio', extension: 'ogg' });
    expect(detectInboundMedia(ascii('#!AMR\n'))).toMatchObject({ kind: 'audio', extension: 'amr' });
    expect(detectInboundMedia(ascii('ID3'))).toMatchObject({ kind: 'audio', extension: 'mp3' });
    expect(detectInboundMedia(bytes(0xff, 0xfb, 0x90))).toMatchObject({ kind: 'audio', extension: 'mp3' });
    expect(detectInboundMedia(bytes(0xff, 0xf1, 0x50))).toMatchObject({ kind: 'audio', extension: 'aac' });
    expect(detectInboundMedia(bytes(0x1a, 0x45, 0xdf, 0xa3))).toMatchObject({ kind: 'video', extension: 'webm' });
    const mp4 = ascii('ftypisom', 4);
    expect(detectInboundMedia(mp4)).toMatchObject({ kind: 'video', extension: 'mp4', contentType: 'video/mp4' });
    expect(detectInboundMedia(ascii('ftyp3gp4', 4))).toMatchObject({ kind: 'video', extension: '3gp' });
    expect(detectInboundMedia(ascii('ftypM4A ', 4))).toMatchObject({ kind: 'audio', extension: 'm4a' });
  });

  it('rechaza lo que se puede mostrar con riesgo o no se reconoce: HTML, SVG, ejecutables, comprimidos y archivos vacíos', () => {
    for (const text of ['<html><script>alert(1)</script>', '<svg xmlns="http://www.w3.org/2000/svg"/>', '<?xml version="1.0"?>', 'GIF89a', 'PK\u0003\u0004', 'MZ\u0090\u0000', '#!/bin/sh\n']) {
      expect(detectInboundMedia(ascii(text)), text).toBeNull();
    }
    expect(detectInboundMedia(new Uint8Array())).toBeNull();
    expect(detectInboundMedia(bytes(0x00, 0x01, 0x02))).toBeNull();
  });
});
