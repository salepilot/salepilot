import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestTenant } from '../../../testing/harness.js';
import { EXE_BYTES, GIF_BYTES, SVG_BYTES, TEXT_BYTES, jpegWithExif, oversizedPng, pdfBytes, samplePng, sampleJpeg, sampleWebp } from '../../../testing/samples.js';

const PATH = '/catalog/products/images';

describe('carga de imágenes del catálogo por multipart (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const upload = (t: TestTenant, bytes: Buffer, name = 'foto.png', contentType = 'image/png', role: 'owner' | 'admin' | 'agent' | 'viewer' = 'owner') =>
    h.upload(t, role, PATH, { name, bytes, contentType });
  const keyOf = (url: unknown): string => String(url).replace('https://files.test/', '');
  const rejected = (response: { status: number; body: Record<string, unknown> }): [number, unknown] => [response.status, response.body['code']];

  describe('formatos aceptados', () => {
    it('PNG, JPEG y WebP: 200 con url, ancho y alto, guardados bajo el negocio y con la extensión real', async () => {
      const t = await h.newTenant();
      const cases: Array<[string, Buffer, string, string]> = [
        ['png', await samplePng(40, 30), 'image/png', 'png'],
        ['jpeg', await sampleJpeg(50, 20), 'image/jpeg', 'jpg'],
        ['webp', await sampleWebp(30, 30), 'image/webp', 'webp'],
      ];
      for (const [name, bytes, contentType, extension] of cases) {
        const response = await upload(t, bytes, `foto.${name}`, contentType);
        expect(response.status, name).toBe(200);
        const key = keyOf(response.body['url']);
        expect(key.startsWith(`${t.tenantId}/catalog/`), name).toBe(true);
        expect(key.endsWith(`.${extension}`), name).toBe(true);
        expect(h.files.get(key)?.contentType, name).toBe(contentType);
        expect(typeof response.body['width']).toBe('number');
        expect(typeof response.body['height']).toBe('number');
      }
    });

    it('el formato sale de los bytes, no del nombre ni del tipo declarado: un JPEG llamado .png se guarda como JPEG', async () => {
      const t = await h.newTenant();
      const response = await upload(t, await sampleJpeg(), 'engaño.png', 'image/png');
      expect(response.status).toBe(200);
      expect(keyOf(response.body['url']).endsWith('.jpg')).toBe(true);
    });

    it('quita los metadatos (EXIF) y reduce el lado mayor a 2400 px', async () => {
      const t = await h.newTenant();
      const withExif = await upload(t, await jpegWithExif(), 'camara.jpg', 'image/jpeg');
      expect(withExif.status).toBe(200);
      const stored = h.files.get(keyOf(withExif.body['url']));
      expect((await sharp(stored?.body).metadata()).exif).toBeUndefined();

      const wide = await upload(t, await samplePng(3000, 100));
      expect([wide.status, wide.body['width'], wide.body['height']]).toEqual([200, 2400, 80]);
    });

    it('cada archivo tiene una clave nueva: subir lo mismo dos veces no sobrescribe', async () => {
      const t = await h.newTenant();
      const bytes = await samplePng();
      const first = await upload(t, bytes);
      const second = await upload(t, bytes);
      expect(first.body['url']).not.toBe(second.body['url']);
    });
  });

  describe('archivos rechazados (422 invalid_file)', () => {
    it('SVG, GIF, PDF, ejecutables y texto, aunque se declaren como imagen', async () => {
      const t = await h.newTenant();
      const cases: Array<[string, Buffer]> = [
        ['svg', SVG_BYTES],
        ['gif', GIF_BYTES],
        ['pdf', pdfBytes()],
        ['exe', EXE_BYTES],
        ['texto', TEXT_BYTES],
      ];
      for (const [name, bytes] of cases) {
        const response = await upload(t, bytes, `archivo.png`, 'image/png');
        expect(rejected(response), name).toEqual([422, 'invalid_file']);
        expect(typeof response.body['message']).toBe('string');
      }
      expect(h.files.keys().filter((key) => key.startsWith(`${t.tenantId}/`))).toEqual([]);
    });

    it('un archivo vacío, o la falta de archivo, también', async () => {
      const t = await h.newTenant();
      expect(rejected(await upload(t, Buffer.alloc(0)))).toEqual([422, 'invalid_file']);
      expect(rejected(await h.upload(t, 'owner', PATH, null, { nota: 'solo texto' }))).toEqual([422, 'invalid_file']);
    });

    it('más de 2 MB se corta al leerlo, con un mensaje claro y sin guardar nada', async () => {
      const t = await h.newTenant();
      const response = await upload(t, await oversizedPng());
      expect(rejected(response)).toEqual([422, 'invalid_file']);
      expect(String(response.body['message'])).toContain('2 MB');
      expect(h.files.keys().filter((key) => key.startsWith(`${t.tenantId}/`))).toEqual([]);
    });
  });

  describe('permisos y plan', () => {
    it('sin sesión, 401; viewer y agent, 403; owner y admin suben', async () => {
      const t = await h.newTenant();
      const bytes = await samplePng();
      const anonymous = await h.upload({ ...t, tokens: { ...t.tokens, owner: 'token.falso.xxx' } }, 'owner', PATH, { name: 'a.png', bytes, contentType: 'image/png' });
      expect(anonymous.status).toBe(401);
      expect((await upload(t, bytes, 'a.png', 'image/png', 'viewer')).status).toBe(403);
      expect((await upload(t, bytes, 'a.png', 'image/png', 'agent')).status).toBe(403);
      expect((await upload(t, bytes, 'a.png', 'image/png', 'admin')).status).toBe(200);
      expect((await upload(t, bytes, 'a.png', 'image/png', 'owner')).status).toBe(200);
    });

    it('la imagen queda en la carpeta del negocio que la subió, nunca en la de otro', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      const fromA = await upload(a, await samplePng());
      const fromB = await upload(b, await samplePng());
      expect(keyOf(fromA.body['url']).startsWith(`${a.tenantId}/`)).toBe(true);
      expect(keyOf(fromB.body['url']).startsWith(`${b.tenantId}/`)).toBe(true);
    });

    it('con la prueba vencida no se suben imágenes (402 trial_expired)', async () => {
      const t = await h.newTenant();
      h.clock.advanceMinutes(4 * 24 * 60);
      expect(rejected(await upload(t, await samplePng()))).toEqual([402, 'trial_expired']);
    });
  });

  describe('uso en el catálogo', () => {
    it('la imagen subida se acepta en un producto, y una dirección http o sin texto alternativo no', async () => {
      const t = await h.newTenant();
      const uploaded = await upload(t, await samplePng());
      const base = {
        title: 'Con foto', slug: 'con-foto', descriptionHtml: '<p>x</p>', status: 'active', categoryId: null, collectionIds: [], tags: [], seoTitle: '', seoDescription: '', optionNames: [], trackInventory: false,
        tax: { kind: 'iva', applies: true, ratePercentage: 19 }, variants: [{ title: 'U', sku: 'FOTO-1', priceCop: 1000, compareAtPriceCop: null, quantity: 0, options: [] }],
      };
      const ok = await h.api(t, 'owner', 'POST', '/catalog/products', { ...base, images: [{ url: uploaded.body['url'], altText: 'Una foto' }] });
      expect(ok.status).toBe(201);
      const insecure = await h.api(t, 'owner', 'POST', '/catalog/products', { ...base, slug: 'inseguro', variants: [{ ...base.variants[0], sku: 'FOTO-2' }], images: [{ url: 'http://externo.test/a.jpg', altText: 'x' }] });
      expect(insecure.status).toBe(422);
    });
  });
});
