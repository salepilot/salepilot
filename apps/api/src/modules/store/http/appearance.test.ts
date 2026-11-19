import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type ApiResult, type Harness, type Role, type TestTenant } from '../../../testing/harness.js';
import { EXE_BYTES, GIF_BYTES, TEXT_BYTES, pdfBytes, samplePng, sampleJpeg } from '../../../testing/samples.js';

type Json = Record<string, unknown>;

describe('apariencia, imágenes y RUT de la tienda (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const people = () => h.newTenant({ users: true });
  const settings = (t: TestTenant, role: Role = 'owner') => h.api(t, role, 'GET', '/store-settings');
  const versionOf = (body: Json): number => Number(body['version']);
  const draftOf = (body: Json): Json => structuredClone(Object(body['appearance']));
  const publishedOf = (body: Json): Json => Object(body['publishedAppearance']);
  const colorsOf = (appearance: Json): Json => Object(appearance['colors']);
  const patch = (t: TestTenant, version: number, appearance: Json, role: Role = 'owner') => h.api(t, role, 'PATCH', '/store-settings/appearance', { version, appearance });
  const publish = (t: TestTenant, role: Role = 'owner') => h.api(t, role, 'POST', '/store-settings/appearance/publish');
  const fieldsOf = (response: ApiResult): string[] => {
    const fields = Object(response.body['details'])['fields'];
    return Array.isArray(fields) ? fields.map((field) => String(Object(field)['field'])) : [];
  };
  const list = (body: Json): Json[] => (Array.isArray(body['items']) ? body['items'].map((item) => Object(item)) : []);

  /** Guarda un borrador con el color indicado y devuelve la configuración resultante. */
  const saveColor = async (t: TestTenant, primary: string): Promise<Json> => {
    const current = (await settings(t)).body;
    const draft = draftOf(current);
    draft['colors'] = { primary, accent: null };
    const saved = await patch(t, versionOf(current), draft);
    expect(saved.status).toBe(200);
    return saved.body;
  };

  describe('borrador', () => {
    it('la apariencia inicial ya cumple las reglas: se guarda y publica tal cual', async () => {
      const t = await people();
      const current = (await settings(t)).body;
      expect((await patch(t, versionOf(current), draftOf(current))).status).toBe(200);
      expect((await publish(t)).status).toBe(200);
    });

    it('guarda solo el borrador: sube la versión, no toca lo publicado ni los datos legales', async () => {
      const t = await people();
      const before = (await settings(t)).body;
      const saved = await saveColor(t, '#0f766e');
      expect(versionOf(saved)).toBe(versionOf(before) + 1);
      expect(colorsOf(Object(saved['appearance']))).toMatchObject({ primary: '#0f766e' });
      expect(colorsOf(publishedOf(saved))).toMatchObject({ primary: colorsOf(publishedOf(before))['primary'] });
      expect(saved['legalData']).toEqual(before['legalData']);
      expect(saved['status']).toBe('draft');
    });

    it('con una versión vieja, 409 version_conflict y nada cambia', async () => {
      const t = await people();
      const first = (await settings(t)).body;
      await saveColor(t, '#0f766e');
      const stale = await patch(t, versionOf(first), draftOf(first));
      expect([stale.status, stale.body['code']]).toEqual([409, 'version_conflict']);
      expect(colorsOf(draftOf((await settings(t)).body))).toMatchObject({ primary: '#0f766e' });
    });

    it('solo owner y admin guardan; sin sesión, 401', async () => {
      const t = await people();
      const current = (await settings(t)).body;
      const draft = draftOf(current);
      expect((await patch(t, versionOf(current), draft, 'viewer')).status).toBe(403);
      expect((await patch(t, versionOf(current), draft, 'agent')).status).toBe(403);
      expect((await patch(t, versionOf(current), draft, 'admin')).status).toBe(200);
      const anonymous = await h.call('PATCH', '/store-settings/appearance', { version: 1, appearance: draft });
      expect(anonymous.status).toBe(401);
    });

    it('con la prueba vencida no se guarda (402 trial_expired)', async () => {
      const t = await people();
      const current = (await settings(t)).body;
      h.clock.advanceMinutes(4 * 24 * 60);
      const blocked = await patch(t, versionOf(current), draftOf(current));
      expect([blocked.status, blocked.body['code']]).toEqual([402, 'trial_expired']);
    });
  });

  describe('reglas de apariencia que decide el servidor', () => {
    const rejectWith = async (change: (draft: Json) => void): Promise<ApiResult> => {
      const t = await people();
      const current = (await settings(t)).body;
      const draft = draftOf(current);
      change(draft);
      return patch(t, versionOf(current), draft);
    };

    it('un color principal sin contraste AA se rechaza con appearance_contrast y la ruta del campo', async () => {
      const response = await rejectWith((draft) => void (draft['colors'] = { primary: '#ffeb3b', accent: null }));
      expect([response.status, response.body['code']]).toEqual([422, 'appearance_contrast']);
      expect(fieldsOf(response)).toContain('appearance.colors.primary');
    });

    it('un acento sin contraste suficiente se rechaza; uno válido pasa', async () => {
      const bad = await rejectWith((draft) => void (draft['colors'] = { primary: '#4f46e5', accent: '#fde68a' }));
      expect([bad.status, bad.body['code']]).toEqual([422, 'appearance_contrast']);
      expect(fieldsOf(bad)).toContain('appearance.colors.accent');
      const good = await rejectWith((draft) => void (draft['colors'] = { primary: '#4f46e5', accent: '#9a3412' }));
      expect(good.status).toBe(200);
    });

    it('un color que no es #RRGGBB lo rechaza el contrato (422)', async () => {
      const response = await rejectWith((draft) => void (draft['colors'] = { primary: 'rojo', accent: null }));
      expect(response.status).toBe(422);
    });

    it('las secciones deben ser las de la estructura: una ajena, o apagar una obligatoria, se rechaza', async () => {
      const foreign = await rejectWith((draft) => void (draft['sections'] = [{ key: 'hero', enabled: true }, { key: 'featured', enabled: true }]));
      expect(foreign.status).toBe(422);
      expect(fieldsOf(foreign)).toContain('appearance.sections');
      const required = await rejectWith((draft) => {
        draft['sections'] = (Array.isArray(draft['sections']) ? draft['sections'] : []).map((section) => (Object(section)['key'] === 'featured' ? { key: 'featured', enabled: false } : section));
      });
      expect(required.status).toBe(422);
      expect(fieldsOf(required)).toContain('appearance.sections.featured');
    });

    it('las opiniones exigen la confirmación de que son reales y autorizadas', async () => {
      const content = (confirmed: boolean) => (draft: Json): void => {
        draft['content'] = { ...Object(draft['content']), testimonials: [{ quote: 'Excelente servicio', author: 'Ana' }], testimonialsConfirmed: confirmed };
      };
      const unconfirmed = await rejectWith(content(false));
      expect(unconfirmed.status).toBe(422);
      expect(fieldsOf(unconfirmed)).toContain('appearance.content.testimonialsConfirmed');
      expect((await rejectWith(content(true))).status).toBe(200);
    });

    it('un banner no escribe precios, descuentos ni urgencia artificial', async () => {
      const banner = (title: string, text: string) => (draft: Json): void => {
        draft['banners'] = [{ style: 'text', title, text, ctaLabel: null, ctaTarget: null, image: null }];
      };
      const price = await rejectWith(banner('20% de descuento', 'Todo el catálogo'));
      expect(price.status).toBe(422);
      expect(fieldsOf(price)).toContain('appearance.banners.0.title');
      const urgency = await rejectWith(banner('Novedades', 'Solo por hoy en la tienda'));
      expect(fieldsOf(urgency)).toContain('appearance.banners.0.text');
      expect((await rejectWith(banner('Nueva colección', 'Mira lo que llegó'))).status).toBe(200);
    });

    it('las imágenes deben ser https o subidas a la tienda y llevar texto alternativo', async () => {
      const logo = (url: string, alt: string) => (draft: Json): void => {
        draft['logo'] = { url, alt, width: 100, height: 40, focalX: 0.5, focalY: 0.5 };
      };
      const insecure = await rejectWith(logo('http://externo.test/logo.png', 'Logo'));
      expect(fieldsOf(insecure)).toContain('appearance.logo.url');
      const script = await rejectWith(logo('javascript:alert(1)', 'Logo'));
      expect(script.status).toBe(422);
      const noAlt = await rejectWith(logo('https://cdn.test/logo.png', '  '));
      expect(fieldsOf(noAlt)).toContain('appearance.logo.alt');
      expect((await rejectWith(logo('https://cdn.test/logo.png', 'Logo del negocio'))).status).toBe(200);
    });

    it('reúne todos los problemas en una sola respuesta', async () => {
      const response = await rejectWith((draft) => {
        draft['colors'] = { primary: '#ffeb3b', accent: '#fde68a' };
        draft['banners'] = [{ style: 'text', title: '50% off', text: null, ctaLabel: null, ctaTarget: null, image: null }];
      });
      expect(fieldsOf(response)).toEqual(expect.arrayContaining(['appearance.colors.primary', 'appearance.colors.accent', 'appearance.banners.0.title']));
    });
  });

  describe('publicación y versiones', () => {
    it('publicar promueve el borrador y la tienda pública lo usa solo después', async () => {
      const t = await people();
      const store = await h.newStore(t);
      const before = await h.shop(store, 'GET', '/config');
      const original = String(colorsOf(Object(before.body['appearance']))['primary']);

      await saveColor(t, '#0f766e');
      expect(colorsOf(Object((await h.shop(store, 'GET', '/config')).body['appearance']))['primary']).toBe(original);

      const published = await publish(t);
      expect(published.status).toBe(200);
      expect(colorsOf(publishedOf(published.body))['primary']).toBe('#0f766e');
      expect(colorsOf(Object((await h.shop(store, 'GET', '/config')).body['appearance']))['primary']).toBe('#0f766e');
    });

    it('cada publicación crea una versión con quién la hizo; solo la última es la vigente', async () => {
      const t = await people();
      await saveColor(t, '#0f766e');
      await publish(t);
      await saveColor(t, '#1d4ed8');
      await publish(t, 'admin');
      const versions = await h.api(t, 'owner', 'GET', '/store-settings/appearance/versions');
      expect(versions.status).toBe(200);
      const items = list(versions.body);
      expect(items).toHaveLength(2);
      expect(items.map((item) => item['isCurrent'])).toEqual([true, false]);
      expect(items.map((item) => item['publishedByName'])).toEqual(['Persona admin', 'Persona owner']);
      expect(String(items[0]?.['id'])).toMatch(/^apv_/);
    });

    it('conserva las últimas 10 versiones: la más antigua se descarta', async () => {
      const t = await people();
      const colors = ['#0f766e', '#1d4ed8', '#be123c', '#334155', '#6d28d9', '#047857', '#92400e', '#155e75', '#9f1239', '#3730a3', '#166534', '#7c2d12'];
      for (const color of colors) {
        await saveColor(t, color);
        expect((await publish(t)).status).toBe(200);
      }
      const items = list((await h.api(t, 'owner', 'GET', '/store-settings/appearance/versions')).body);
      expect(items).toHaveLength(10);
      expect(await h.mongo.db.collection('store_appearance_versions').countDocuments({ tenantId: t.tenantId })).toBe(10);
    });

    it('el servidor vuelve a validar al publicar: un borrador que no cumple no se publica (422 appearance_contrast)', async () => {
      const t = await people();
      const current = (await settings(t)).body;
      const draft = draftOf(current);
      draft['colors'] = { primary: '#ffeb3b', accent: null };
      await h.mongo.db.collection('store_settings').updateOne({ tenantId: t.tenantId }, { $set: { appearance: draft } });
      const response = await publish(t);
      expect([response.status, response.body['code']]).toEqual([422, 'appearance_contrast']);
      expect(colorsOf(publishedOf((await settings(t)).body))['primary']).not.toBe('#ffeb3b');
      expect(list((await h.api(t, 'owner', 'GET', '/store-settings/appearance/versions')).body)).toEqual([]);
    });

    it('solo owner y admin publican y ven las versiones', async () => {
      const t = await people();
      expect((await publish(t, 'viewer')).status).toBe(403);
      expect((await publish(t, 'agent')).status).toBe(403);
      expect((await h.api(t, 'viewer', 'GET', '/store-settings/appearance/versions')).status).toBe(403);
      expect((await h.api(t, 'agent', 'GET', '/store-settings/appearance/versions')).status).toBe(403);
    });

    it('restaura una versión como borrador sin publicar; el id de otro negocio o desconocido es 404; con versión vieja, 409', async () => {
      const t = await people();
      const other = await people();
      await saveColor(t, '#0f766e');
      await publish(t);
      await saveColor(t, '#1d4ed8');
      const versions = list((await h.api(t, 'owner', 'GET', '/store-settings/appearance/versions')).body);
      const id = String(versions[0]?.['id']);

      const current = (await settings(t)).body;
      const stale = await h.api(t, 'owner', 'POST', `/store-settings/appearance/versions/${id}/restore`, { version: versionOf(current) - 1 });
      expect([stale.status, stale.body['code']]).toEqual([409, 'version_conflict']);

      const restored = await h.api(t, 'owner', 'POST', `/store-settings/appearance/versions/${id}/restore`, { version: versionOf(current) });
      expect(restored.status).toBe(200);
      expect(colorsOf(Object(restored.body['appearance']))['primary']).toBe('#0f766e');
      expect(colorsOf(publishedOf(restored.body))['primary']).toBe('#0f766e');
      await saveColor(t, '#be123c');
      const draftNow = (await settings(t)).body;
      const again = await h.api(t, 'owner', 'POST', `/store-settings/appearance/versions/${id}/restore`, { version: versionOf(draftNow) });
      expect(colorsOf(Object(again.body['appearance']))['primary']).toBe('#0f766e');
      expect(colorsOf(publishedOf(again.body))['primary']).toBe('#0f766e');

      const latest = (await settings(t)).body;
      expect((await h.api(other, 'owner', 'POST', `/store-settings/appearance/versions/${id}/restore`, { version: versionOf((await settings(other)).body) })).status).toBe(404);
      expect((await h.api(t, 'owner', 'POST', '/store-settings/appearance/versions/apv_desconocida/restore', { version: versionOf(latest) })).status).toBe(404);
    });
  });

  describe('recorrido de ayuda por persona', () => {
    it('nace sin completar, se guarda por persona y se puede reiniciar', async () => {
      const t = await people();
      expect((await h.api(t, 'owner', 'GET', '/store-settings/appearance/guidance')).body).toEqual({ tourCompleted: false });
      expect((await h.api(t, 'owner', 'PUT', '/store-settings/appearance/guidance', { tourCompleted: true })).body).toEqual({ tourCompleted: true });
      expect((await h.api(t, 'owner', 'GET', '/store-settings/appearance/guidance')).body).toEqual({ tourCompleted: true });
      expect((await h.api(t, 'admin', 'GET', '/store-settings/appearance/guidance')).body).toEqual({ tourCompleted: false });
      expect((await h.api(t, 'owner', 'PUT', '/store-settings/appearance/guidance', { tourCompleted: false })).body).toEqual({ tourCompleted: false });
    });

    it('valida el cuerpo (422) y solo owner y admin lo usan', async () => {
      const t = await people();
      expect((await h.api(t, 'owner', 'PUT', '/store-settings/appearance/guidance', { tourCompleted: 'sí' })).status).toBe(422);
      expect((await h.api(t, 'viewer', 'GET', '/store-settings/appearance/guidance')).status).toBe(403);
      expect((await h.api(t, 'agent', 'PUT', '/store-settings/appearance/guidance', { tourCompleted: true })).status).toBe(403);
    });
  });

  describe('sugerencias de estilo', () => {
    const suggest = (t: TestTenant, prompt: string, role: Role = 'owner') => h.api(t, role, 'POST', '/store-settings/appearance/suggestions', { prompt });

    it('devuelve hasta 3 propuestas según las palabras del pedido, sin guardar nada', async () => {
      const t = await people();
      const before = (await settings(t)).body;
      const response = await suggest(t, 'Quiero un estilo elegante y sobrio para joyería');
      expect(response.status).toBe(200);
      const items = list(response.body);
      expect(items.length).toBeGreaterThanOrEqual(1);
      expect(items.length).toBeLessThanOrEqual(3);
      expect(String(items[0]?.['id'])).toBe('sug_elegant');
      expect((await settings(t)).body).toEqual(before);
    });

    it('sin coincidencias ofrece propuestas por defecto', async () => {
      const items = list((await suggest(await people(), 'xyz')).body);
      expect(items.map((item) => item['id'])).toEqual(['sug_modern', 'sug_elegant']);
    });

    it('cada propuesta es aplicable: sus valores pasan las reglas del servidor (contraste y secciones incluidas)', async () => {
      const t = await people();
      for (const prompt of ['elegante', 'moderno', 'alegre', 'oferta', 'servicio']) {
        const [first] = list((await suggest(t, prompt)).body);
        const style = Object(first?.['style']);
        const current = (await settings(t)).body;
        const draft = { ...draftOf(current), ...style };
        const saved = await patch(t, versionOf(current), draft);
        expect(saved.status, `${prompt}: ${saved.raw}`).toBe(200);
      }
    });

    it('valida el pedido (vacío o de más de 300 caracteres, 422) y solo owner y admin lo usan', async () => {
      const t = await people();
      expect((await suggest(t, '   ')).status).toBe(422);
      expect((await suggest(t, 'x'.repeat(301))).status).toBe(422);
      expect((await suggest(t, 'moderno', 'viewer')).status).toBe(403);
      expect((await suggest(t, 'moderno', 'agent')).status).toBe(403);
    });
  });

  describe('imágenes de la apariencia (multipart)', () => {
    const PATH = '/store-settings/appearance/images';
    const send = (t: TestTenant, bytes: Buffer | null, kind: string | null = 'logo', name = 'logo.png', role: Role = 'owner') =>
      h.upload(t, role, PATH, bytes ? { name, bytes, contentType: 'image/png' } : null, kind === null ? {} : { kind });

    it('sube JPG o PNG: 200 con url y dimensiones, guardado bajo el negocio y registrado en la biblioteca', async () => {
      const t = await people();
      const png = await send(t, await samplePng(64, 32), 'logo', 'Mi logo.png');
      expect([png.status, png.body['width'], png.body['height']]).toEqual([200, 64, 32]);
      expect(String(png.body['url']).startsWith(`https://files.test/${t.tenantId}/store/`)).toBe(true);
      const jpeg = await send(t, await sampleJpeg(20, 20), 'hero', 'portada.jpg');
      expect(jpeg.status).toBe(200);

      const library = list((await h.api(t, 'owner', 'GET', PATH)).body);
      expect(library.map((asset) => asset['fileName'])).toEqual(['portada.jpg', 'Mi logo.png']);
      expect(library[1]).toMatchObject({ url: png.body['url'], width: 64, height: 32 });
      expect(String(library[0]?.['id'])).toMatch(/^media_/);
    });

    it('cada negocio ve solo su biblioteca, y viewer puede leerla pero no subir', async () => {
      const a = await people();
      const b = await people();
      await send(a, await samplePng());
      expect(list((await h.api(b, 'owner', 'GET', PATH)).body)).toEqual([]);
      expect(list((await h.api(a, 'viewer', 'GET', PATH)).body)).toHaveLength(1);
      expect((await send(a, await samplePng(), 'logo', 'x.png', 'viewer')).status).toBe(403);
      expect((await send(a, await samplePng(), 'logo', 'x.png', 'agent')).status).toBe(403);
    });

    it('«kind» es obligatorio y debe ser uno de los cinco usos (422)', async () => {
      const t = await people();
      const bytes = await samplePng();
      expect((await send(t, bytes, null)).status).toBe(422);
      expect((await send(t, bytes, 'avatar')).status).toBe(422);
      for (const kind of ['logo', 'hero', 'story', 'partner', 'banner']) expect((await send(t, bytes, kind)).status, kind).toBe(200);
    });

    it('rechaza lo que no es JPG, PNG o WebP (422 invalid_file) y no registra nada en la biblioteca', async () => {
      const t = await people();
      for (const bytes of [GIF_BYTES, TEXT_BYTES, EXE_BYTES, pdfBytes()]) {
        const response = await send(t, bytes);
        expect([response.status, response.body['code']]).toEqual([422, 'invalid_file']);
      }
      expect(list((await h.api(t, 'owner', 'GET', PATH)).body)).toEqual([]);
    });

    it('limpia el nombre original: sin rutas ni caracteres de control', async () => {
      const t = await people();
      await send(t, await samplePng(), 'logo', '..\\..\\carpeta/<b>secreto</b>.png');
      const [asset] = list((await h.api(t, 'owner', 'GET', PATH)).body);
      expect(String(asset?.['fileName'])).not.toMatch(/[\\/<>]/);
      expect(String(asset?.['fileName']).length).toBeGreaterThan(0);
    });

    it('una imagen subida se acepta como logo del borrador', async () => {
      const t = await people();
      const uploaded = await send(t, await samplePng(80, 40));
      const current = (await settings(t)).body;
      const draft = draftOf(current);
      draft['logo'] = { url: uploaded.body['url'], alt: 'Logo', width: uploaded.body['width'], height: uploaded.body['height'], focalX: 0.5, focalY: 0.5 };
      expect((await patch(t, versionOf(current), draft)).status).toBe(200);
    });
  });

  describe('RUT (documento tributario, privado)', () => {
    const PATH = '/store-settings/rut';
    const send = (t: TestTenant, bytes: Buffer | null, name = 'RUT.pdf', role: Role = 'owner') => h.upload(t, role, PATH, bytes ? { name, bytes, contentType: 'application/octet-stream' } : null);
    const legal = { companyName: 'Negocio SAS', nit: '900123456-7', address: 'Calle 1 # 2-3', phone: '+573001234567', supportEmail: 'soporte@negocio.co' };
    const policies = { terms: 'Términos', privacy: 'Privacidad', shipping: 'Envíos', returns: 'Devoluciones', warranty: 'Garantía', rightOfWithdrawal: 'Retracto', paymentReversal: 'Reversión', pqr: 'PQR' };
    const put = (t: TestTenant, version: number, rut: { rutFileName: string; rutFileUrl: string }) =>
      h.api(t, 'owner', 'PUT', '/store-settings', {
        version,
        legalData: { ...legal, ...rut },
        policies,
        pqrChannelUrl: 'https://negocio.co/pqr',
        termsUrl: 'https://negocio.co/terminos',
        privacyUrl: 'https://negocio.co/privacidad',
        assistantEnabled: false,
        legalReviewedDate: '2026-11-01',
      });

    it('acepta PDF, JPG y PNG por su firma: devuelve nombre y la dirección estable del panel, y lo guarda en la carpeta privada', async () => {
      const t = await people();
      const cases: Array<[Buffer, string, string]> = [
        [pdfBytes(), 'pdf', 'RUT 2026.pdf'],
        [await sampleJpeg(), 'jpg', 'rut.jpg'],
        [await samplePng(), 'png', 'rut.png'],
      ];
      for (const [bytes, extension, name] of cases) {
        const response = await send(t, bytes, name);
        expect(response.status, extension).toBe(200);
        expect(response.body['rutFileName']).toBe(name);
        expect(String(response.body['rutFileUrl'])).toMatch(/\/api\/v1\/store-settings\/rut$/);
        const stored = await h.mongo.db.collection('store_settings').findOne({ tenantId: t.tenantId });
        expect(String(Object(stored?.['rutFile'])['key'])).toMatch(new RegExp(`^${t.tenantId}/rut/[A-Za-z0-9_-]+\\.${extension}$`));
      }
    });

    it('nunca sale en la API pública de la tienda ni en una dirección pública del almacenamiento', async () => {
      const t = await people();
      const store = await h.newStore(t);
      const response = await send(t, pdfBytes());
      const config = await h.shop(store, 'GET', '/config');
      expect(config.raw).not.toContain('/rut/');
      expect(config.raw).not.toContain(String(response.body['rutFileUrl']));
      expect(response.raw).not.toContain(`${t.tenantId}/rut`);
    });

    it('rechaza por contenido (422 invalid_file), aunque el nombre diga .pdf: GIF, texto, ejecutables; también vacío y sin archivo', async () => {
      const t = await people();
      for (const bytes of [GIF_BYTES, TEXT_BYTES, EXE_BYTES]) {
        const response = await send(t, bytes, 'RUT.pdf');
        expect([response.status, response.body['code']]).toEqual([422, 'invalid_file']);
      }
      expect((await send(t, Buffer.alloc(0))).status).toBe(422);
      expect((await send(t, null)).status).toBe(422);
      expect(h.files.keys().filter((key) => key.startsWith(`${t.tenantId}/rut/`))).toEqual([]);
    });

    it('pesa máximo 512 KB: 512 KB exactos pasan y un byte más no', async () => {
      const t = await people();
      const limit = 512 * 1024;
      const exact = pdfBytes(limit - pdfBytes().length);
      expect(exact.length).toBe(limit);
      expect((await send(t, exact)).status).toBe(200);
      const over = await send(t, pdfBytes(limit - pdfBytes().length + 1));
      expect([over.status, over.body['code']]).toEqual([422, 'invalid_file']);
    });

    it('limpia el nombre original (sin rutas ni caracteres de control)', async () => {
      const t = await people();
      const response = await send(t, pdfBytes(), '../../etc/passwd\u0000.pdf');
      expect(response.status).toBe(200);
      // El nombre se queda con lo que va después de la última barra y sin caracteres de control.
      expect(response.body['rutFileName']).toBe('passwd.pdf');
    });

    it('solo owner y admin lo suben; sin sesión, 401', async () => {
      const t = await people();
      expect((await send(t, pdfBytes(), 'RUT.pdf', 'viewer')).status).toBe(403);
      expect((await send(t, pdfBytes(), 'RUT.pdf', 'agent')).status).toBe(403);
      expect((await send(t, pdfBytes(), 'RUT.pdf', 'admin')).status).toBe(200);
      const anonymous = await h.upload({ ...t, tokens: { ...t.tokens, owner: 'token.falso.xxx' } }, 'owner', PATH, { name: 'RUT.pdf', bytes: pdfBytes(), contentType: 'application/pdf' });
      expect(anonymous.status).toBe(401);
    });

    it('no sube la versión de la configuración: el panel sube el RUT y guarda enseguida con la versión que ya tenía', async () => {
      const t = await people();
      const before = (await settings(t)).body;
      const uploaded = await send(t, pdfBytes(), 'RUT.pdf');
      expect(versionOf((await settings(t)).body)).toBe(versionOf(before));
      const saved = await put(t, versionOf(before), { rutFileName: String(uploaded.body['rutFileName']), rutFileUrl: String(uploaded.body['rutFileUrl']) });
      expect(saved.status).toBe(200);
      expect(Object(saved.body['legalData'])['rutFileUrl']).toBe(uploaded.body['rutFileUrl']);
    });

    it('el enlace guardado solo puede ser el de la copia subida (o vacío): una dirección ajena es 422', async () => {
      const t = await people();
      const version = versionOf((await settings(t)).body);
      const foreign = await put(t, version, { rutFileName: 'RUT.pdf', rutFileUrl: 'https://sitio-falso.test/rut.pdf' });
      expect(foreign.status).toBe(422);
      expect(JSON.stringify(foreign.body['details'])).toContain('legalData.rutFileUrl');
      // Sin haber subido nada, ni siquiera la dirección propia vale.
      const own = await put(t, version, { rutFileName: 'RUT.pdf', rutFileUrl: 'http://localhost:3000/api/v1/store-settings/rut' });
      expect(own.status).toBe(422);
      expect((await put(t, version, { rutFileName: '', rutFileUrl: '' })).status).toBe(200);
    });

    it('la lectura redirige (302) a una dirección temporal de 5 minutos, sin caché; sin RUT, 404', async () => {
      const t = await people();
      expect((await h.api(t, 'owner', 'GET', PATH)).status).toBe(404);
      await send(t, pdfBytes());
      const response = await h.api(t, 'owner', 'GET', PATH);
      expect(response.status).toBe(302);
      expect(response.headers['cache-control']).toBe('no-store');
      const location = response.headers['location'] ?? '';
      expect(location).toContain(`${t.tenantId}/rut/`);
      expect(location).toContain('presigned=GET');
      expect(location).toContain('expires=300');
    });

    it('solo owner y admin lo leen; el RUT de un negocio no se ve desde otro', async () => {
      const a = await people();
      const b = await people();
      await send(a, pdfBytes());
      expect((await h.api(a, 'viewer', 'GET', PATH)).status).toBe(403);
      expect((await h.api(a, 'agent', 'GET', PATH)).status).toBe(403);
      expect((await h.api(a, 'admin', 'GET', PATH)).status).toBe(302);
      expect((await h.api(b, 'owner', 'GET', PATH)).status).toBe(404);
    });

    it('con la prueba vencida no se sube (402 trial_expired)', async () => {
      const t = await people();
      h.clock.advanceMinutes(4 * 24 * 60);
      const response = await send(t, pdfBytes());
      expect([response.status, response.body['code']]).toEqual([402, 'trial_expired']);
    });
  });
});
