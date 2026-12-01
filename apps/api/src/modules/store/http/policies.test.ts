import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestStore } from '../../../testing/harness.js';

type Json = Record<string, unknown>;
const items = (body: Json): Json[] => (Array.isArray(body['items']) ? body['items'].map((item) => Object(item)) : []);

describe('políticas por documento, historial y extensiones', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  /** Tienda publicada con todos sus documentos y datos legales completos. */
  const newStore = async (): Promise<TestStore> => {
    const store = await h.newStore(await h.newTenant(), { stock: 3 });
    const keys = ['terms', 'privacy', 'shipping', 'returns', 'warranty', 'rightOfWithdrawal', 'paymentReversal', 'pqr'];
    await h.patchDoc('store_settings', store.tenant.tenantId, {
      policies: Object.fromEntries(keys.map((key) => [key, `Texto de ${key}.`])),
      policiesUpdatedAt: h.clock.now(),
      legalData: {
        companyName: 'Negocio de Prueba SAS',
        nit: '900123456-7',
        address: 'Calle 1 # 2-3, Bogotá',
        phone: '+573001112233',
        supportEmail: 'ayuda@ejemplo.co',
      },
    });
    return store;
  };
  const settingsOf = async (store: TestStore): Promise<Json> => (await h.api(store.tenant, 'owner', 'GET', '/store-settings')).body;
  const patch = (store: TestStore, content: string, policiesVersion: unknown) =>
    h.api(store.tenant, 'owner', 'PATCH', '/store-settings/policies/shipping', { content, policiesVersion });

  it('publicar un documento crea una versión sin cambiar la versión general', async () => {
    const store = await newStore();
    const before = await settingsOf(store);

    const saved = await patch(store, 'Enviamos en tres días hábiles.', before['policiesVersion']);

    expect(saved.status).toBe(200);
    expect(saved.body['version']).toBe(before['version']);
    expect(saved.body['policiesVersion']).toBe(Number(before['policiesVersion']) + 1);
    const versions = items((await h.api(store.tenant, 'viewer', 'GET', '/store-settings/policies/versions')).body);
    expect(versions[0]).toMatchObject({ version: saved.body['policiesVersion'], isCurrent: true });
    // La versión anterior se conserva: prueba qué aceptó quien compró antes.
    expect(versions.some((version) => version['version'] === before['policiesVersion'] && version['isCurrent'] === false)).toBe(true);

    const same = await patch(store, 'Enviamos en tres días hábiles.', saved.body['policiesVersion']);
    expect(same.body['policiesVersion']).toBe(saved.body['policiesVersion']);
    const stale = await patch(store, 'Otro texto.', before['policiesVersion']);
    expect(stale.status).toBe(409);
    expect(stale.body['code']).toBe('version_conflict');
  });

  it('un formulario anterior no devuelve el texto viejo de un documento ya publicado', async () => {
    const store = await newStore();
    const before = await settingsOf(store);
    await patch(store, 'Texto nuevo de envíos.', before['policiesVersion']);

    const full = await h.api(store.tenant, 'owner', 'PUT', '/store-settings', {
      version: before['version'],
      policiesVersion: before['policiesVersion'],
      legalData: before['legalData'],
      policies: before['policies'],
      pqrChannelUrl: before['pqrChannelUrl'],
      termsUrl: before['termsUrl'],
      privacyUrl: before['privacyUrl'],
      assistantEnabled: false,
      legalReviewedDate: before['legalReviewedDate'],
    });

    expect(full.status).toBe(409);
    expect(Object((await settingsOf(store))['policies']).shipping).toBe('Texto nuevo de envíos.');
  });

  it('vaciar un documento devuelve la tienda a borrador y restaurar publica una versión nueva', async () => {
    const store = await newStore();
    const before = await settingsOf(store);
    const emptied = await patch(store, '', before['policiesVersion']);
    expect(emptied.body['status']).toBe('draft');

    const previous = items((await h.api(store.tenant, 'owner', 'GET', '/store-settings/policies/versions')).body).find(
      (version) => version['version'] === before['policiesVersion'],
    );
    const restored = await h.api(store.tenant, 'owner', 'POST', `/store-settings/policies/versions/${previous?.['id']}/restore`, {
      version: emptied.body['version'],
    });
    expect(restored.status).toBe(200);
    expect(restored.body['policies']).toEqual(before['policies']);
    expect(restored.body['policiesVersion']).toBe(Number(emptied.body['policiesVersion']) + 1);

    const other = await h.newTenant();
    const foreign = await h.api(other, 'owner', 'POST', `/store-settings/policies/versions/${previous?.['id']}/restore`, { version: 1 });
    expect(foreign.status).toBeGreaterThanOrEqual(404);
  });

  it('guarda los enlaces externos solo con https', async () => {
    const store = await newStore();
    const { policiesVersion } = await settingsOf(store);
    const links = { policiesVersion, pqrChannelUrl: 'https://ejemplo.co/pqr', termsUrl: '', privacyUrl: '' };
    const saved = await h.api(store.tenant, 'admin', 'PATCH', '/store-settings/policy-links', links);
    expect(saved.body).toMatchObject({ pqrChannelUrl: 'https://ejemplo.co/pqr', policiesVersion });
    const insecure = await h.api(store.tenant, 'admin', 'PATCH', '/store-settings/policy-links', { ...links, termsUrl: 'http://ejemplo.co' });
    expect(insecure.status).toBe(422);
  });

  it('sin extensiones registradas la lista va vacía y activar una desconocida es 404', async () => {
    const store = await newStore();
    expect((await h.api(store.tenant, 'owner', 'GET', '/store-settings/extensions')).body).toEqual({ items: [] });
    expect((await h.api(store.tenant, 'owner', 'PUT', '/store-settings/extensions/ext_x', { enabled: true })).status).toBe(404);
    expect((await h.api(store.tenant, 'admin', 'PUT', '/store-settings/extensions/ext_x', { enabled: true })).status).toBe(403);
    expect((await h.shop(store, 'GET', '/extensions')).body).toEqual({ items: [] });
  });
});
