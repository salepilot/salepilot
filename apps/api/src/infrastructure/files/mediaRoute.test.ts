import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerLocalMediaRoute } from './mediaRoute.js';

describe('ruta local de medios (solo desarrollo)', () => {
  let dir: string;
  let app: FastifyInstance;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'salepilot-media-'));
    for (const folder of ['catalog', 'store', 'rut', 'media']) await mkdir(join(dir, 'ten_1', folder), { recursive: true });
    await writeFile(join(dir, 'ten_1', 'store', 'logo.png'), Buffer.from('png'));
    await writeFile(join(dir, 'ten_1', 'rut', 'copia.pdf'), Buffer.from('%PDF-1.4'));
    await writeFile(join(dir, 'ten_1', 'media', 'att_1.ogg'), Buffer.from('OggS'));
    app = Fastify();
    registerLocalMediaRoute(app, dir);
    await app.ready();
  });
  afterAll(async () => {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  });

  it('sirve las imágenes públicas con tipo correcto, sin adivinar el contenido y con caché larga', async () => {
    const response = await app.inject({ method: 'GET', url: '/media/ten_1/store/logo.png' });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('image/png');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['cache-control']).toContain('immutable');
  });

  it('nunca sirve la carpeta privada del RUT: 404 aunque el archivo exista', async () => {
    const response = await app.inject({ method: 'GET', url: '/media/ten_1/rut/copia.pdf' });
    expect(response.statusCode).toBe(404);
  });

  it('nunca sirve la carpeta privada de adjuntos de clientes: 404 aunque el archivo exista', async () => {
    const response = await app.inject({ method: 'GET', url: '/media/ten_1/media/att_1.ogg' });
    expect(response.statusCode).toBe(404);
  });

  it('rechaza claves que se salen del directorio o no tienen la forma esperada', async () => {
    for (const url of ['/media/../../etc/passwd', '/media/ten_1/store/../../../secreto.png', '/media/ten_1/store/logo.svg', '/media/ten_1/logo.png']) {
      expect((await app.inject({ method: 'GET', url })).statusCode, url).toBe(404);
    }
  });
});
