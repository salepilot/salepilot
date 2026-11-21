import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestTenant } from '../../../testing/harness.js';

describe('contactos (API completa, Mongo en memoria)', { timeout: 180_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  let phoneSeq = 0;
  const phone = (): string => `+57300${String(1_000_000 + (phoneSeq += 1))}`;
  const create = (t: TestTenant, body: Record<string, unknown> = {}, role: 'owner' | 'admin' | 'agent' | 'viewer' = 'owner') =>
    h.api(t, role, 'POST', '/contacts', { fullName: 'Ana Pérez', phone: phone(), ...body });
  const items = (body: Record<string, unknown>): Array<Record<string, unknown>> => (Array.isArray(body['items']) ? body['items'].map((item) => Object(item)) : []);

  describe('crear', () => {
    it('crea con teléfono E.164, canal por defecto y totales en cero', async () => {
      const t = await h.newTenant();
      const created = await create(t, { email: 'ana@ejemplo.co' });
      expect(created.status).toBe(201);
      expect(created.body).toMatchObject({ fullName: 'Ana Pérez', email: 'ana@ejemplo.co', channel: 'whatsapp', tags: [], notes: null, totalOrdersCount: 0, totalSpentCop: 0 });
      expect(String(created.body['id'])).toMatch(/^con_/);
    });

    it('valida nombre, teléfono E.164 y correo con el campo en el 422', async () => {
      const t = await h.newTenant();
      for (const [field, body] of [['fullName', { fullName: '   ' }], ['phone', { phone: '3001234567' }], ['email', { email: 'no-es-correo' }]] as const) {
        const bad = await create(t, body);
        expect(bad.status).toBe(422);
        expect(JSON.stringify(bad.body['details'])).toContain(field);
      }
    });

    it('el teléfono es único por negocio (409 con el id del existente) y se puede repetir en otro negocio', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      const number = phone();
      const first = await create(a, { phone: number });
      const clash = await create(a, { phone: number, fullName: 'Otra Persona' });
      expect(clash.status).toBe(409);
      expect(JSON.stringify(clash.body)).toContain(String(first.body['id']));
      expect((await create(b, { phone: number })).status).toBe(201);
    });

    it('dos altas simultáneas del mismo teléfono dejan un solo contacto', async () => {
      const t = await h.newTenant();
      const number = phone();
      const results = await Promise.all(Array.from({ length: 4 }, () => create(t, { phone: number })));
      expect(results.filter((result) => result.status === 201)).toHaveLength(1);
      expect(await h.mongo.db.collection('contacts').countDocuments({ tenantId: t.tenantId, phone: number })).toBe(1);
    });

    it('owner, admin y agent crean; viewer no; con la prueba vencida tampoco', async () => {
      const t = await h.newTenant();
      for (const role of ['owner', 'admin', 'agent'] as const) expect((await create(t, {}, role)).status).toBe(201);
      expect((await create(t, {}, 'viewer')).status).toBe(403);
      h.clock.advanceMinutes(4 * 24 * 60);
      expect((await create(t)).status).toBe(402);
      expect((await h.api(t, 'viewer', 'GET', '/contacts')).status).toBe(200);
    });
  });

  describe('listar y buscar', () => {
    it('busca por nombre y teléfono sin distinguir mayúsculas ni tildes, y pagina por cursor', async () => {
      const t = await h.newTenant();
      await create(t, { fullName: 'José Ñáñez', phone: '+573111111111' });
      await create(t, { fullName: 'María López', phone: '+573222222222' });
      for (let i = 0; i < 3; i += 1) await create(t, { fullName: `Relleno ${i}` });
      expect(items((await h.api(t, 'viewer', 'GET', '/contacts?q=jose%20nanez')).body)).toHaveLength(1);
      expect(items((await h.api(t, 'agent', 'GET', '/contacts?q=222222')).body)).toHaveLength(1);
      expect(items((await h.api(t, 'owner', 'GET', '/contacts?q=MARIA')).body)).toHaveLength(1);

      const first = await h.api(t, 'owner', 'GET', '/contacts?limit=2');
      const second = await h.api(t, 'owner', 'GET', `/contacts?limit=2&cursor=${encodeURIComponent(String(first.body['nextCursor']))}`);
      const third = await h.api(t, 'owner', 'GET', `/contacts?limit=2&cursor=${encodeURIComponent(String(second.body['nextCursor']))}`);
      const ids = [...items(first.body), ...items(second.body), ...items(third.body)].map((item) => item['id']);
      expect(ids).toHaveLength(5);
      expect(new Set(ids).size).toBe(5);
    });

    it('cada negocio ve solo sus contactos', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      const created = await create(a);
      expect(items((await h.api(b, 'owner', 'GET', '/contacts')).body)).toHaveLength(0);
      expect((await h.api(b, 'owner', 'GET', `/contacts/${String(created.body['id'])}`)).status).toBe(404);
      expect((await h.api(b, 'owner', 'PATCH', `/contacts/${String(created.body['id'])}`, { notes: 'x' })).status).toBe(404);
    });
  });

  describe('editar', () => {
    it('cambia etiquetas y notas; valida largos y cantidad', async () => {
      const t = await h.newTenant();
      const created = await create(t);
      const id = String(created.body['id']);
      const edited = await h.api(t, 'agent', 'PATCH', `/contacts/${id}`, { tags: [' vip ', 'mayorista'], notes: 'Prefiere WhatsApp' });
      expect(edited.body).toMatchObject({ tags: ['vip', 'mayorista'], notes: 'Prefiere WhatsApp' });
      expect((await h.api(t, 'owner', 'PATCH', `/contacts/${id}`, { tags: Array.from({ length: 21 }, (_, i) => `t${i}`) })).status).toBe(422);
      expect((await h.api(t, 'owner', 'PATCH', `/contacts/${id}`, { tags: ['x'.repeat(31)] })).status).toBe(422);
      expect((await h.api(t, 'owner', 'PATCH', `/contacts/${id}`, { notes: 'x'.repeat(2001) })).status).toBe(422);
      expect((await h.api(t, 'viewer', 'PATCH', `/contacts/${id}`, { notes: 'x' })).status).toBe(403);
      expect((await h.api(t, 'owner', 'PATCH', `/contacts/${id}`, { notes: null })).body['notes']).toBeNull();
    });

    it('el nombre y el teléfono no se cambian por esta vía', async () => {
      const t = await h.newTenant();
      const created = await create(t, { fullName: 'Nombre Original' });
      const edited = await h.api(t, 'owner', 'PATCH', `/contacts/${String(created.body['id'])}`, { notes: 'x', fullName: 'Hackeado', phone: '+573999999999' });
      expect(edited.status === 200 || edited.status === 422).toBe(true);
      const after = await h.api(t, 'owner', 'GET', `/contacts/${String(created.body['id'])}`);
      expect(after.body).toMatchObject({ fullName: 'Nombre Original', phone: created.body['phone'] });
    });
  });

  describe('supresión de datos personales', () => {
    it('solo owner y admin; deja el contacto sin datos, libera el teléfono y es 404 si no existe', async () => {
      const t = await h.newTenant();
      const number = phone();
      const created = await create(t, { phone: number, email: 'borrar@ejemplo.co', fullName: 'Persona Borrable' });
      const id = String(created.body['id']);
      await h.api(t, 'owner', 'PATCH', `/contacts/${id}`, { tags: ['vip'], notes: 'Dato sensible' });
      expect((await h.api(t, 'agent', 'POST', `/contacts/${id}/erasure`)).status).toBe(403);
      expect((await h.api(t, 'viewer', 'POST', `/contacts/${id}/erasure`)).status).toBe(403);
      expect((await h.api(t, 'admin', 'POST', `/contacts/${id}/erasure`)).status).toBe(204);

      const after = await h.docById('contacts', id);
      const text = JSON.stringify(after);
      for (const personal of ['Persona Borrable', number, 'borrar@ejemplo.co', 'Dato sensible', 'vip']) expect(text).not.toContain(personal);
      expect(after?.['erasedAt']).not.toBeNull();
      expect((await create(t, { phone: number })).status).toBe(201);
      expect((await h.api(t, 'owner', 'POST', '/contacts/con_no_existe/erasure')).status).toBe(404);
    });

    it('no se puede borrar el contacto de otro negocio', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      const created = await create(a);
      expect((await h.api(b, 'owner', 'POST', `/contacts/${String(created.body['id'])}/erasure`)).status).toBe(404);
      expect((await h.api(a, 'owner', 'GET', `/contacts/${String(created.body['id'])}`)).status).toBe(200);
    });
  });
});
