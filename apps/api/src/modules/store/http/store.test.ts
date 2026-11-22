import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectWompi, startHarness, type Harness, type TestTenant } from '../../../testing/harness.js';

describe('configuración y publicación de la tienda (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const settings = (t: TestTenant) => h.api(t, 'owner', 'GET', '/store-settings');
  const legal = { companyName: 'Negocio SAS', nit: '900123456-7', address: 'Calle 1 # 2-3', phone: '+573001234567', supportEmail: 'soporte@negocio.co', rutFileName: '', rutFileUrl: '' };
  const policies = { terms: 'Términos', privacy: 'Privacidad', shipping: 'Envíos', returns: 'Devoluciones', warranty: 'Garantía', rightOfWithdrawal: 'Retracto', paymentReversal: 'Reversión', pqr: 'PQR' };
  const update = (t: TestTenant, version: number, change: Record<string, unknown> = {}, role: 'owner' | 'admin' | 'agent' | 'viewer' = 'owner') =>
    h.api(t, role, 'PUT', '/store-settings', {
      version,
      legalData: legal,
      policies,
      pqrChannelUrl: 'https://negocio.co/pqr',
      termsUrl: 'https://negocio.co/terminos',
      privacyUrl: 'https://negocio.co/privacidad',
      assistantEnabled: false,
      legalReviewedDate: '2026-11-01',
      ...change,
    });
  const missing = (body: Record<string, unknown>): string[] => {
    const readiness = Object(body['readiness']);
    return Array.isArray(readiness['items']) ? readiness['items'].map((item) => Object(item)).filter((item) => item['isMet'] === false).map((item) => String(item['key'])) : [];
  };
  const productBody = {
    title: 'Producto', slug: 'producto', descriptionHtml: '<p>x</p>', status: 'active', categoryId: null, collectionIds: [], tags: [], images: [], seoTitle: '', seoDescription: '', optionNames: [], trackInventory: false,
    tax: { kind: 'iva', applies: true, ratePercentage: 19 }, variants: [{ title: 'U', sku: 'S1', priceCop: 1000, compareAtPriceCop: null, quantity: 0, options: [] }],
  };
  const delivery = (t: TestTenant, items: unknown[]) => h.api(t, 'owner', 'PUT', '/store-settings/delivery-options', { items });
  const oneOption = { name: 'Envío', costCop: 1000, estimatedDays: '2 días', isEnabled: true };
  const bank = { isEnabled: true, bankName: 'Banco', accountNumber: '123', holderName: 'Titular', instructions: '' };

  describe('la tienda nace en borrador, sin textos inventados', () => {
    it('se crea al primer acceso con un slug del nombre del negocio y todos los requisitos sin cumplir', async () => {
      const t = await h.newTenant({ users: true });
      const view = await settings(t);
      expect(view.status).toBe(200);
      expect(view.body).toMatchObject({ status: 'draft', version: expect.any(Number) });
      expect(String(view.body['slug'])).toMatch(/^[a-z0-9-]+$/);
      expect(String(view.body['publicUrl'])).toContain(String(view.body['slug']));
      expect(missing(view.body).sort()).toEqual(['delivery_method', 'legal_data', 'legal_review', 'payment_method', 'policies', 'visible_product']);
      expect(Object(view.body['legalData'])).toMatchObject({ companyName: '', nit: '' });
    });

    it('cada negocio tiene su propio slug, siempre único', async () => {
      const slugs = new Set<string>();
      for (let i = 0; i < 4; i += 1) slugs.add(String((await settings(await h.newTenant({ users: true }))).body['slug']));
      expect(slugs.size).toBe(4);
    });

    it('viewer lee; agent no; solo owner y admin escriben', async () => {
      const t = await h.newTenant();
      expect((await h.api(t, 'viewer', 'GET', '/store-settings')).status).toBe(200);
      expect((await h.api(t, 'agent', 'GET', '/store-settings')).status).toBe(403);
      const version = Number((await settings(t)).body['version']);
      expect((await update(t, version, {}, 'viewer')).status).toBe(403);
      expect((await update(t, version, {}, 'agent')).status).toBe(403);
      expect((await update(t, version, {}, 'admin')).status).toBe(200);
    });
  });

  describe('guardar datos legales y políticas', () => {
    it('guarda, sube la versión y marca los requisitos de datos, revisión y políticas', async () => {
      const t = await h.newTenant();
      const first = await settings(t);
      const saved = await update(t, Number(first.body['version']));
      expect(saved.status).toBe(200);
      expect(Number(saved.body['version'])).toBeGreaterThan(Number(first.body['version']));
      expect(missing(saved.body).sort()).toEqual(['delivery_method', 'payment_method', 'visible_product']);
      expect(saved.body['legalReviewedDate']).toBe('2026-11-01');
    });

    it('una versión vieja da 409 version_conflict y no pisa lo guardado', async () => {
      const t = await h.newTenant();
      const version = Number((await settings(t)).body['version']);
      await update(t, version);
      const stale = await update(t, version, { legalData: { ...legal, companyName: 'Pisado' } });
      expect([stale.status, stale.body['code']]).toEqual([409, 'version_conflict']);
      expect(Object((await settings(t)).body['legalData'])['companyName']).toBe('Negocio SAS');
    });

    it('dos guardados simultáneos con la misma versión: uno gana y el otro recibe el conflicto', async () => {
      const t = await h.newTenant();
      const version = Number((await settings(t)).body['version']);
      const results = await Promise.all([update(t, version, { legalData: { ...legal, companyName: 'A' } }), update(t, version, { legalData: { ...legal, companyName: 'B' } })]);
      expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
    });

    it('los enlaces deben ser https y la fecha de revisión AAAA-MM-DD (422 con el campo)', async () => {
      const t = await h.newTenant();
      const version = Number((await settings(t)).body['version']);
      const bad = await update(t, version, { termsUrl: 'http://inseguro.co', legalReviewedDate: '01/11/2026' });
      expect(bad.status).toBe(422);
      expect(JSON.stringify(bad.body['details'])).toMatch(/termsUrl|legalReviewedDate/);
    });

    it('cambiar las políticas sube la versión de políticas que aceptan los compradores', async () => {
      const t = await h.newTenant();
      const first = await settings(t);
      const saved = await update(t, Number(first.body['version']));
      expect(Number(saved.body['policiesVersion'])).toBeGreaterThan(Number(first.body['policiesVersion']));
      const again = await update(t, Number(saved.body['version']));
      expect(again.body['policiesVersion']).toBe(saved.body['policiesVersion']);
      const edited = await update(t, Number(again.body['version']), { policies: { ...policies, terms: 'Términos nuevos' } });
      expect(Number(edited.body['policiesVersion'])).toBeGreaterThan(Number(saved.body['policiesVersion']));
    });

    it('con la prueba vencida no se puede escribir (402), pero sí leer', async () => {
      const t = await h.newTenant();
      const version = Number((await settings(t)).body['version']);
      h.clock.advanceMinutes(4 * 24 * 60);
      expect((await update(t, version)).status).toBe(402);
      expect((await settings(t)).status).toBe(200);
    });
  });

  describe('reglas de compra', () => {
    it('solo el owner las cambia; valida montos enteros y envío gratis ≥ compra mínima', async () => {
      const t = await h.newTenant();
      expect((await h.api(t, 'admin', 'PUT', '/store-settings/purchase-rules', { freeShippingFromCop: null, minimumOrderCop: null })).status).toBe(403);
      const ok = await h.api(t, 'owner', 'PUT', '/store-settings/purchase-rules', { freeShippingFromCop: 150_000, minimumOrderCop: 50_000 });
      expect(ok.body).toMatchObject({ freeShippingFromCop: 150_000, minimumOrderCop: 50_000 });
      const inverted = await h.api(t, 'owner', 'PUT', '/store-settings/purchase-rules', { freeShippingFromCop: 10_000, minimumOrderCop: 50_000 });
      expect(inverted.status).toBe(422);
      expect((await h.api(t, 'owner', 'PUT', '/store-settings/purchase-rules', { freeShippingFromCop: 1500.5, minimumOrderCop: null })).status).toBe(422);
      expect((await h.api(t, 'viewer', 'GET', '/store-settings/purchase-rules')).body).toMatchObject({ freeShippingFromCop: 150_000 });
    });
  });

  describe('opciones de entrega', () => {
    it('crea con id propio, conserva el id al reenviarlo y trata un id ajeno como opción nueva', async () => {
      const t = await h.newTenant();
      const first = await delivery(t, [oneOption]);
      const id = String(Object(Array.isArray(first.body['items']) ? first.body['items'][0] : {})['id']);
      expect(id).toMatch(/^del_/);
      const kept = await delivery(t, [{ ...oneOption, id, costCop: 2000 }, { ...oneOption, id: 'del_inventado', name: 'Otra' }]);
      const items = Array.isArray(kept.body['items']) ? kept.body['items'].map((item) => Object(item)) : [];
      expect(items[0]).toMatchObject({ id, costCop: 2000 });
      expect(items[1]?.['id']).not.toBe('del_inventado');
    });

    it('valida nombre, plazo, monto entero y máximo de 5 (422 con el campo)', async () => {
      const t = await h.newTenant();
      expect((await delivery(t, [{ ...oneOption, name: '   ' }])).status).toBe(422);
      expect((await delivery(t, [{ ...oneOption, estimatedDays: ' ' }])).status).toBe(422);
      expect((await delivery(t, [{ ...oneOption, costCop: -1 }])).status).toBe(422);
      expect((await delivery(t, Array.from({ length: 6 }, () => oneOption))).status).toBe(422);
      expect((await delivery(t, Array.from({ length: 5 }, () => oneOption))).status).toBe(200);
    });

    it('agent y viewer no las ven ni las cambian', async () => {
      const t = await h.newTenant();
      for (const role of ['agent', 'viewer'] as const) expect((await h.api(t, role, 'GET', '/store-settings/delivery-options')).status).toBe(403);
    });
  });

  describe('pagos manuales', () => {
    it('la transferencia activa exige banco, cuenta y titular; contra entrega no pide nada', async () => {
      const t = await h.newTenant();
      const bad = await h.api(t, 'owner', 'PUT', '/store-settings/payments/manual', { bankTransfer: { ...bank, bankName: '', holderName: ' ' }, cashOnDelivery: { isEnabled: true, instructions: '' } });
      expect(bad.status).toBe(422);
      expect(JSON.stringify(bad.body['details'])).toContain('bankTransfer');
      const ok = await h.api(t, 'admin', 'PUT', '/store-settings/payments/manual', { bankTransfer: { ...bank, isEnabled: false }, cashOnDelivery: { isEnabled: true, instructions: 'Paga al recibir' } });
      expect(ok.status).toBe(200);
      expect(Object(ok.body['manualMethods'])['cashOnDelivery']).toMatchObject({ isEnabled: true });
    });

    it('la dirección de eventos de la pasarela es la de su negocio', async () => {
      const t = await h.newTenant();
      const payments = await h.api(t, 'viewer', 'GET', '/store-settings/payments');
      expect(String(payments.body['webhookUrl'])).toContain(`/webhooks/pagos/${t.tenantId}`);
    });
  });

  describe('publicar', () => {
    const readyStore = async (): Promise<TestTenant> => {
      const t = await h.newTenant();
      await h.api(t, 'owner', 'POST', '/catalog/products', productBody);
      await h.api(t, 'owner', 'PUT', '/store-settings/payments/manual', { bankTransfer: bank, cashOnDelivery: { isEnabled: false, instructions: '' } });
      await delivery(t, [oneOption]);
      await update(t, Number((await settings(t)).body['version']));
      return t;
    };

    it('sin cumplir todo da 422 store_not_ready con la lista de lo que falta', async () => {
      const t = await h.newTenant();
      const refused = await h.api(t, 'owner', 'POST', '/store-settings/publish');
      expect([refused.status, refused.body['code']]).toEqual([422, 'store_not_ready']);
      expect(JSON.stringify(refused.body['details'])).toContain('legal_data');
      expect((await settings(t)).body).toMatchObject({ status: 'draft' });
    });

    it('con todo listo publica; la tienda empieza a responder y al despublicar vuelve a 404', async () => {
      const t = await readyStore();
      const published = await h.api(t, 'admin', 'POST', '/store-settings/publish');
      expect(published.status).toBe(200);
      expect(published.body).toMatchObject({ status: 'published' });
      expect(missing(published.body)).toEqual([]);

      const slug = String(published.body['slug']);
      const store = { tenant: t, slug, host: `${slug}.localhost`, productId: '', variantId: '', deliveryOptionId: '', priceCop: 0 };
      expect((await h.shop(store, 'GET', '/config')).status).toBe(200);
      expect((await h.api(t, 'owner', 'POST', '/store-settings/unpublish')).body).toMatchObject({ status: 'draft' });
      expect((await h.shop(store, 'GET', '/config')).body['code']).toBe('store_unavailable');
    });

    it('la tienda declara taxIncluded y cada producto, si exige elegir variante (calculado del catálogo)', async () => {
      const t = await readyStore();
      await h.api(t, 'owner', 'POST', '/catalog/products', {
        ...productBody, title: 'Camiseta', slug: 'camiseta', optionNames: ['Talla'],
        variants: [
          { title: 'S', sku: 'C-S', priceCop: 2000, compareAtPriceCop: null, quantity: 0, options: ['S'] },
          { title: 'M', sku: 'C-M', priceCop: 2000, compareAtPriceCop: null, quantity: 0, options: ['M'] },
        ],
      });
      const published = await h.api(t, 'admin', 'POST', '/store-settings/publish');
      const slug = String(published.body['slug']);
      const store = { tenant: t, slug, host: `${slug}.localhost`, productId: '', variantId: '', deliveryOptionId: '', priceCop: 0 };
      expect((await h.shop(store, 'GET', '/config')).body['taxIncluded']).toBe(true);
      const list = await h.shop(store, 'GET', '/products');
      const bySlug = (name: string) => (list.body['items'] as Array<Record<string, unknown>>).find((item) => item['slug'] === name);
      expect(bySlug('camiseta')).toMatchObject({ hasVariants: true, requiresVariantSelection: true });
      expect(bySlug('producto')).toMatchObject({ hasVariants: false, requiresVariantSelection: false });
    });

    it('agent y viewer no publican', async () => {
      const t = await readyStore();
      for (const role of ['agent', 'viewer'] as const) expect((await h.api(t, role, 'POST', '/store-settings/publish')).status).toBe(403);
    });

    it('una pasarela conectada cuenta como método de pago, y al desconectarla la tienda publicada vuelve a borrador', async () => {
      const t = await h.newTenant();
      await h.api(t, 'owner', 'POST', '/catalog/products', productBody);
      await delivery(t, [oneOption]);
      await update(t, Number((await settings(t)).body['version']));
      expect(missing((await settings(t)).body)).toEqual(['payment_method']);
      expect((await connectWompi(h, t)).status).toBe(200);
      expect(missing((await settings(t)).body)).toEqual([]);
      expect((await h.api(t, 'owner', 'POST', '/store-settings/publish')).status).toBe(200);
      await h.api(t, 'owner', 'DELETE', '/store-settings/payments/wompi');
      expect((await settings(t)).body).toMatchObject({ status: 'draft' });
    });

    it('un producto en borrador no cuenta como producto visible', async () => {
      const t = await h.newTenant();
      await h.api(t, 'owner', 'POST', '/catalog/products', { ...productBody, status: 'draft' });
      expect(missing((await settings(t)).body)).toContain('visible_product');
    });

    it('una tienda suspendida no se reactiva sola al publicar (403)', async () => {
      const t = await readyStore();
      await h.mongo.db.collection('store_settings').updateOne({ tenantId: t.tenantId }, { $set: { status: 'suspended' } });
      expect((await h.api(t, 'owner', 'POST', '/store-settings/publish')).status).toBe(403);
    });
  });
});
