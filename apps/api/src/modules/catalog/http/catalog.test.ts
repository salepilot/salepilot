import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type ApiResult, type Harness, type Role, type TestTenant } from '../../../testing/harness.js';

describe('catálogo y vitrina pública (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  let seq = 0;
  const unique = (): string => `p${(seq += 1)}`;
  const product = (overrides: Record<string, unknown> = {}) => {
    const id = unique();
    return {
      title: `Producto ${id}`,
      slug: `producto-${id}`,
      descriptionHtml: '<p>Descripción</p>',
      status: 'active',
      categoryId: null,
      collectionIds: [],
      tags: [],
      images: [],
      seoTitle: '',
      seoDescription: '',
      optionNames: [],
      trackInventory: true,
      tax: { kind: 'iva', applies: true, ratePercentage: 19 },
      variants: [{ title: 'Único', sku: `SKU-${id}`, priceCop: 50_000, compareAtPriceCop: null, quantity: 5, options: [] }],
      ...overrides,
    };
  };
  const create = (t: TestTenant, body: Record<string, unknown> = product(), role: Role = 'owner') => h.api(t, role, 'POST', '/catalog/products', body);
  const items = (body: Record<string, unknown>): Array<Record<string, unknown>> => (Array.isArray(body['items']) ? body['items'].map((item) => Object(item)) : []);
  const variantsOf = (body: Record<string, unknown>): Array<Record<string, unknown>> => (Array.isArray(body['variants']) ? body['variants'].map((item) => Object(item)) : []);
  /** Cuerpo de actualización a partir del producto actual. */
  const asInput = (body: Record<string, unknown>, change: Record<string, unknown> = {}): Record<string, unknown> => {
    const keep = ['title', 'slug', 'descriptionHtml', 'status', 'categoryId', 'collectionIds', 'tags', 'images', 'seoTitle', 'seoDescription', 'optionNames', 'trackInventory', 'tax'];
    return {
      ...Object.fromEntries(keep.map((key) => [key, body[key]])),
      variants: variantsOf(body).map((v) => ({ id: v['id'], title: v['title'], sku: v['sku'], priceCop: v['priceCop'], compareAtPriceCop: v['compareAtPriceCop'], quantity: v['quantity'], options: v['options'] })),
      ...change,
    };
  };
  const problemsOf = (response: ApiResult): string => JSON.stringify(response.body['details']);

  describe('crear y validar', () => {
    it('crea con ids propios, variante con id, impuesto normalizado y descripción saneada', async () => {
      const t = await h.newTenant();
      const created = await create(t, product({ descriptionHtml: '<p>Hola</p><script>alert(1)</script><img src="x" onerror="alert(1)">', tax: { kind: 'iva', applies: false, ratePercentage: 0 } }));
      expect(created.status).toBe(201);
      expect(String(created.body['id'])).toMatch(/^prd_/);
      expect(String(variantsOf(created.body)[0]?.['id'])).toMatch(/^var_/);
      expect(created.body['tax']).toMatchObject({ applies: false, ratePercentage: 0 });
      expect(String(created.body['descriptionHtml'])).not.toMatch(/<script|onerror/i);
      expect(String(created.body['descriptionHtml'])).toContain('Hola');
    });

    it('el slug es único por negocio (409 slug_taken) pero se puede repetir en otro negocio', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      const body = product({ slug: 'mismo-slug' });
      expect((await create(a, body)).status).toBe(201);
      const again = await create(a, product({ slug: 'mismo-slug' }));
      expect([again.status, again.body['code']]).toEqual([409, 'slug_taken']);
      expect((await create(b, body)).status).toBe(201);
    });

    it('el SKU es único por negocio entre productos (409 sku_taken) sin distinguir mayúsculas ni tildes', async () => {
      const t = await h.newTenant();
      await create(t, product({ variants: [{ title: 'A', sku: 'CAMISÁ-01', priceCop: 1000, compareAtPriceCop: null, quantity: 1, options: [] }] }));
      const clash = await create(t, product({ variants: [{ title: 'B', sku: 'camisa-01', priceCop: 1000, compareAtPriceCop: null, quantity: 1, options: [] }] }));
      expect([clash.status, clash.body['code']]).toEqual([409, 'sku_taken']);
    });

    it('un producto activo exige impuesto definido; un borrador puede no tenerlo', async () => {
      const t = await h.newTenant();
      const noTax = await create(t, product({ tax: null }));
      expect(noTax.status).toBe(422);
      expect(problemsOf(noTax)).toContain('tax');
      expect((await create(t, product({ tax: null, status: 'draft' }))).status).toBe(201);
    });

    it('reglas de variantes y precios devuelven todos los problemas con su ruta', async () => {
      const t = await h.newTenant();
      const bad = await create(
        t,
        product({
          optionNames: ['Talla'],
          variants: [
            { title: 'S', sku: 'IGUAL', priceCop: 1000, compareAtPriceCop: 500, quantity: 1, options: ['M'] },
            { title: 'S2', sku: 'igual', priceCop: 2_000_000_000, compareAtPriceCop: null, quantity: 1, options: ['m'] },
          ],
        }),
      );
      expect(bad.status).toBe(422);
      const text = problemsOf(bad);
      for (const part of ['variants.0.compareAtPriceCop', 'variants.1.priceCop', 'variants.1.options', 'variants.1.sku']) expect(text).toContain(part);
    });

    it('las imágenes exigen https y texto alternativo', async () => {
      const t = await h.newTenant();
      const bad = await create(t, product({ images: [{ url: 'http://inseguro.test/a.jpg', altText: '' }] }));
      expect(bad.status).toBe(422);
      expect(problemsOf(bad)).toContain('images.0.url');
      expect(problemsOf(bad)).toContain('images.0.altText');
      expect((await create(t, product({ images: [{ url: 'https://cdn.test/a.jpg', altText: 'Foto' }] }))).status).toBe(201);
    });

    it('las etiquetas se limpian: sin espacios, vacías ni repetidas', async () => {
      const t = await h.newTenant();
      const created = await create(t, product({ tags: [' oferta ', 'Oferta', '', 'nuevo'] }));
      expect(created.body['tags']).toEqual(['oferta', 'nuevo']);
    });

    it('una categoría o colección que no existe da 422', async () => {
      const t = await h.newTenant();
      const bad = await create(t, product({ categoryId: 'cat_no_existe', collectionIds: ['col_no_existe'] }));
      expect(bad.status).toBe(422);
    });
  });

  describe('permisos y plan', () => {
    it('owner y admin escriben; viewer solo lee; agent no entra al catálogo', async () => {
      const t = await h.newTenant();
      expect((await create(t, product(), 'admin')).status).toBe(201);
      expect((await create(t, product(), 'viewer')).status).toBe(403);
      expect((await create(t, product(), 'agent')).status).toBe(403);
      expect((await h.api(t, 'viewer', 'GET', '/catalog/products')).status).toBe(200);
      expect((await h.api(t, 'agent', 'GET', '/catalog/products')).status).toBe(403);
      expect((await h.api(t, 'viewer', 'GET', '/catalog/products/taxonomy')).status).toBe(200);
    });

    it('con la prueba vencida se lee pero no se escribe (402 trial_expired)', async () => {
      const t = await h.newTenant();
      const created = await create(t);
      h.clock.advanceMinutes(4 * 24 * 60);
      const blocked = await create(t);
      expect([blocked.status, blocked.body['code']]).toEqual([402, 'trial_expired']);
      expect((await h.api(t, 'owner', 'GET', `/catalog/products/${String(created.body['id'])}`)).status).toBe(200);
    });

    it('un negocio no ve ni toca los productos de otro (404)', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      const created = await create(a);
      const id = String(created.body['id']);
      expect(items((await h.api(b, 'owner', 'GET', '/catalog/products')).body)).toHaveLength(0);
      expect((await h.api(b, 'owner', 'GET', `/catalog/products/${id}`)).status).toBe(404);
      expect((await h.api(b, 'owner', 'PATCH', `/catalog/products/${id}`, asInput(created.body))).status).toBe(404);
      expect((await h.api(b, 'owner', 'DELETE', `/catalog/products/${id}`)).status).toBe(404);
    });
  });

  describe('listar', () => {
    it('busca por título, SKU y etiquetas sin distinguir mayúsculas ni tildes, y filtra por estado', async () => {
      const t = await h.newTenant();
      await create(t, product({ title: 'Camiseta Ñandú', tags: ['verano'] }));
      await create(t, product({ title: 'Pantalón', status: 'draft', variants: [{ title: 'U', sku: 'PANT-77', priceCop: 1000, compareAtPriceCop: null, quantity: 1, options: [] }] }));
      const search = async (query: string) => items((await h.api(t, 'owner', 'GET', `/catalog/products?${query}`)).body);
      expect(await search('q=nandu')).toHaveLength(1);
      expect(await search('q=VERANO')).toHaveLength(1);
      expect(await search('q=pant-77')).toHaveLength(1);
      expect(await search('status=draft')).toHaveLength(1);
      expect(await search('status=active')).toHaveLength(1);
    });

    it('pagina por cursor sin repetir ni saltar, y un cursor inválido da 422', async () => {
      const t = await h.newTenant();
      for (let i = 0; i < 5; i += 1) await create(t);
      const first = await h.api(t, 'owner', 'GET', '/catalog/products?limit=2');
      const second = await h.api(t, 'owner', 'GET', `/catalog/products?limit=2&cursor=${encodeURIComponent(String(first.body['nextCursor']))}`);
      const third = await h.api(t, 'owner', 'GET', `/catalog/products?limit=2&cursor=${encodeURIComponent(String(second.body['nextCursor']))}`);
      const ids = [...items(first.body), ...items(second.body), ...items(third.body)].map((item) => item['id']);
      expect(ids).toHaveLength(5);
      expect(new Set(ids).size).toBe(5);
      expect(third.body['nextCursor'] ?? null).toBeNull();
      expect((await h.api(t, 'owner', 'GET', '/catalog/products?cursor=basura')).status).toBe(422);
    });
  });

  describe('actualizar y borrar', () => {
    it('conserva el id de las variantes que se envían, crea las nuevas y elimina las omitidas', async () => {
      const t = await h.newTenant();
      const created = await create(t, product({ optionNames: ['Talla'], variants: [
        { title: 'S', sku: '', priceCop: 1000, compareAtPriceCop: null, quantity: 1, options: ['S'] },
        { title: 'M', sku: '', priceCop: 1000, compareAtPriceCop: null, quantity: 1, options: ['M'] },
      ] }));
      const [keep, drop] = variantsOf(created.body);
      const updated = await h.api(t, 'owner', 'PATCH', `/catalog/products/${String(created.body['id'])}`, asInput(created.body, {
        variants: [
          { id: keep?.['id'], title: 'S', sku: '', priceCop: 1500, compareAtPriceCop: null, quantity: 3, options: ['S'] },
          { title: 'L', sku: '', priceCop: 2000, compareAtPriceCop: null, quantity: 2, options: ['L'] },
        ],
      }));
      expect(updated.status).toBe(200);
      const after = variantsOf(updated.body);
      expect(after).toHaveLength(2);
      expect(after[0]).toMatchObject({ id: keep?.['id'], priceCop: 1500 });
      expect(after.map((variant) => variant['id'])).not.toContain(drop?.['id']);
    });

    it('un id de variante ajeno da 422 y borrar lo deja en 404', async () => {
      const t = await h.newTenant();
      const created = await create(t);
      const id = String(created.body['id']);
      const bad = await h.api(t, 'owner', 'PATCH', `/catalog/products/${id}`, asInput(created.body, { variants: [{ id: 'var_ajena', title: 'X', sku: '', priceCop: 1, compareAtPriceCop: null, quantity: 1, options: [] }] }));
      expect(bad.status).toBe(422);
      expect((await h.api(t, 'owner', 'DELETE', `/catalog/products/${id}`)).status).toBe(204);
      expect((await h.api(t, 'owner', 'GET', `/catalog/products/${id}`)).status).toBe(404);
      expect((await h.api(t, 'owner', 'DELETE', `/catalog/products/${id}`)).status).toBe(404);
    });

    it('sin enviar el impuesto se conserva el que tenía y null lo quita', async () => {
      const t = await h.newTenant();
      const created = await create(t, product({ tax: { kind: 'iva', applies: true, ratePercentage: 5 } }));
      const { tax: _tax, ...withoutTax } = asInput(created.body);
      void _tax;
      const kept = await h.api(t, 'owner', 'PATCH', `/catalog/products/${String(created.body['id'])}`, withoutTax);
      expect(kept.body['tax']).toMatchObject({ ratePercentage: 5 });
      const draft = await h.api(t, 'owner', 'PATCH', `/catalog/products/${String(created.body['id'])}`, asInput(kept.body, { tax: null, status: 'draft' }));
      expect(draft.body['tax'] ?? null).toBeNull();
    });
  });

  describe('acciones masivas', () => {
    it('activar, pasar a borrador y archivar cuentan lo actualizado; sobre el máximo da 422', async () => {
      const t = await h.newTenant();
      const a = await create(t, product({ status: 'draft' }));
      const b = await create(t, product({ status: 'draft' }));
      const ids = [String(a.body['id']), String(b.body['id'])];
      expect((await h.api(t, 'owner', 'POST', '/catalog/products/bulk', { productIds: ids, action: 'activate' })).body).toMatchObject({ updatedCount: 2 });
      expect((await h.api(t, 'owner', 'GET', `/catalog/products/${ids[0]}`)).body['status']).toBe('active');
      expect((await h.api(t, 'owner', 'POST', '/catalog/products/bulk', { productIds: ids, action: 'archive' })).body).toMatchObject({ updatedCount: 2 });
      const tooMany = await h.api(t, 'owner', 'POST', '/catalog/products/bulk', { productIds: Array.from({ length: 201 }, (_, i) => `prd_${i}`), action: 'draft' });
      expect(tooMany.status).toBe(422);
    });

    it('no toca productos de otro negocio', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      const mine = await create(a, product({ status: 'draft' }));
      const result = await h.api(b, 'owner', 'POST', '/catalog/products/bulk', { productIds: [String(mine.body['id'])], action: 'activate' });
      expect(result.body).toMatchObject({ updatedCount: 0 });
      expect((await h.api(a, 'owner', 'GET', `/catalog/products/${String(mine.body['id'])}`)).body['status']).toBe('draft');
    });
  });

  describe('inventario', () => {
    const adjust = (t: TestTenant, productId: string, body: Record<string, unknown>) => h.api(t, 'owner', 'POST', `/catalog/products/${productId}/inventory-adjustments`, body);

    it('suma y resta unidades con motivo; no baja de 0 ni pasa el máximo', async () => {
      const t = await h.newTenant();
      const created = await create(t);
      const id = String(created.body['id']);
      const variantId = String(variantsOf(created.body)[0]?.['id']);
      expect((await adjust(t, id, { variantId, delta: 10, reason: 'Compra a proveedor' })).status).toBe(200);
      expect(variantsOf((await h.api(t, 'owner', 'GET', `/catalog/products/${id}`)).body)[0]?.['quantity']).toBe(15);
      expect((await adjust(t, id, { variantId, delta: -15, reason: 'Merma' })).status).toBe(200);
      expect((await adjust(t, id, { variantId, delta: -1, reason: 'Merma' })).status).toBe(422);
      expect((await adjust(t, id, { variantId, delta: 2_000_000, reason: 'Error de digitación' })).status).toBe(422);
    });

    it('ajustes simultáneos nunca dejan el inventario en negativo', async () => {
      const t = await h.newTenant();
      const created = await create(t);
      const id = String(created.body['id']);
      const variantId = String(variantsOf(created.body)[0]?.['id']);
      const results = await Promise.all(Array.from({ length: 8 }, () => adjust(t, id, { variantId, delta: -1, reason: 'Venta en tienda física' })));
      expect(results.filter((result) => result.status === 200)).toHaveLength(5);
      expect(variantsOf((await h.api(t, 'owner', 'GET', `/catalog/products/${id}`)).body)[0]?.['quantity']).toBe(0);
    });

    it('sin inventario controlado o con una variante ajena, 422; el motivo es obligatorio', async () => {
      const t = await h.newTenant();
      const untracked = await create(t, product({ trackInventory: false }));
      const variantId = String(variantsOf(untracked.body)[0]?.['id']);
      expect((await adjust(t, String(untracked.body['id']), { variantId, delta: 1, reason: 'x' })).status).toBe(422);
      const tracked = await create(t);
      expect((await adjust(t, String(tracked.body['id']), { variantId, delta: 1, reason: 'Motivo' })).status).toBe(422);
      expect((await adjust(t, String(tracked.body['id']), { variantId: String(variantsOf(tracked.body)[0]?.['id']), delta: 1 })).status).toBe(422);
    });
  });

  describe('categorías y colecciones', () => {
    it('crea, renombra y borra; el nombre es único sin distinguir mayúsculas ni tildes', async () => {
      const t = await h.newTenant();
      const category = await h.api(t, 'owner', 'POST', '/catalog/categories', { name: 'Ropa Femenina' });
      expect(category.status).toBe(201);
      const clash = await h.api(t, 'owner', 'POST', '/catalog/categories', { name: 'ropa femenína' });
      expect([clash.status, clash.body['code']]).toEqual([409, 'name_taken']);
      expect((await h.api(t, 'owner', 'POST', '/catalog/categories', { name: '   ' })).status).toBe(422);
      const renamed = await h.api(t, 'owner', 'PATCH', `/catalog/categories/${String(category.body['id'])}`, { name: 'Ropa' });
      expect(renamed.body).toMatchObject({ name: 'Ropa' });
      const taxonomy = await h.api(t, 'viewer', 'GET', '/catalog/products/taxonomy');
      expect(JSON.stringify(taxonomy.body)).toContain('Ropa');
      expect((await h.api(t, 'owner', 'DELETE', `/catalog/categories/${String(category.body['id'])}`)).status).toBe(204);
    });

    it('una categoría con productos no se borra (409 category_in_use)', async () => {
      const t = await h.newTenant();
      const category = await h.api(t, 'owner', 'POST', '/catalog/categories', { name: 'Calzado' });
      const categoryId = String(category.body['id']);
      expect((await create(t, product({ categoryId }))).status).toBe(201);
      const blocked = await h.api(t, 'owner', 'DELETE', `/catalog/categories/${categoryId}`);
      expect([blocked.status, blocked.body['code']]).toEqual([409, 'category_in_use']);
    });

    it('las colecciones se crean y se asignan a productos; borrarlas las quita de los productos', async () => {
      const t = await h.newTenant();
      const collection = await h.api(t, 'owner', 'POST', '/catalog/collections', { name: 'Verano' });
      const collectionId = String(collection.body['id']);
      const created = await create(t, product({ collectionIds: [collectionId] }));
      expect(created.body['collectionIds']).toEqual([collectionId]);
      expect((await h.api(t, 'owner', 'DELETE', `/catalog/collections/${collectionId}`)).status).toBe(204);
      expect((await h.api(t, 'owner', 'GET', `/catalog/products/${String(created.body['id'])}`)).body['collectionIds']).toEqual([]);
    });

    it('la taxonomía de un negocio no se mezcla con la de otro', async () => {
      const a = await h.newTenant();
      const b = await h.newTenant();
      await h.api(a, 'owner', 'POST', '/catalog/categories', { name: 'Solo de A' });
      expect(JSON.stringify((await h.api(b, 'owner', 'GET', '/catalog/products/taxonomy')).body)).not.toContain('Solo de A');
      const categoryOfA = String((await h.api(a, 'owner', 'POST', '/catalog/categories', { name: 'Otra de A' })).body['id']);
      expect((await create(b, product({ categoryId: categoryOfA }))).status).toBe(422);
    });
  });

  describe('vitrina pública de la tienda', () => {
    it('solo se ven productos activos; borradores y archivados no, y la ficha pública no filtra campos internos', async () => {
      const t = await h.newTenant();
      const store = await h.newStore(t, { stock: 5 });
      await create(t, product({ title: 'Borrador secreto', slug: 'borrador', status: 'draft' }));
      const listing = await h.shop(store, 'GET', '/products');
      expect(listing.status).toBe(200);
      const titles = items(listing.body).map((item) => item['title'] ?? item['name']);
      expect(JSON.stringify(titles)).not.toContain('Borrador secreto');
      expect(JSON.stringify(titles)).toContain('Producto de prueba');
      expect((await h.shop(store, 'GET', '/products/borrador')).status).toBe(404);
      const detail = await h.shop(store, 'GET', '/products/producto-de-prueba');
      expect(detail.status).toBe(200);
      expect(detail.raw).not.toMatch(/tenantId|searchText|trackInventory"/);
    });

    it('un producto sin existencias se marca no disponible; una tienda en borrador responde 404 store_unavailable', async () => {
      const t = await h.newTenant();
      const store = await h.newStore(t, { stock: 0 });
      const listing = await h.shop(store, 'GET', '/products');
      expect(items(listing.body)[0]?.['isAvailable']).toBe(false);
      expect(String((await h.shop(store, 'GET', '/products/producto-de-prueba')).body['availabilityStatus'])).toMatch(/out|sold|unavailable/i);
      await h.mongo.db.collection('store_settings').updateOne({ tenantId: t.tenantId }, { $set: { status: 'draft' } });
      const hidden = await h.shop(store, 'GET', '/products');
      expect([hidden.status, hidden.body['code']]).toEqual([404, 'store_unavailable']);
    });

    it('una tienda no ve los productos de otra (aislamiento por host)', async () => {
      const a = await h.newStore(await h.newTenant(), { stock: 5 });
      const b = await h.newStore(await h.newTenant(), { stock: 5 });
      await create(a.tenant, product({ title: 'Exclusivo de A', slug: 'exclusivo-a' }));
      expect(JSON.stringify((await h.shop(b, 'GET', '/products')).body)).not.toContain('Exclusivo de A');
      expect((await h.shop(b, 'GET', '/products/exclusivo-a')).status).toBe(404);
      expect((await h.shop(a, 'GET', '/products/exclusivo-a')).status).toBe(200);
    });

    it('busca y filtra por categoría; las categorías vacías no se ofrecen', async () => {
      const t = await h.newTenant();
      const store = await h.newStore(t, { stock: 5 });
      const category = await h.api(t, 'owner', 'POST', '/catalog/categories', { name: 'Hogar' });
      await h.api(t, 'owner', 'POST', '/catalog/categories', { name: 'Vacía' });
      await create(t, product({ title: 'Lámpara Única', slug: 'lampara', categoryId: String(category.body['id']) }));
      const byText = await h.shop(store, 'GET', '/products?q=lampara');
      expect(items(byText.body)).toHaveLength(1);
      const byCategory = await h.shop(store, 'GET', '/products?category=hogar');
      expect(items(byCategory.body)).toHaveLength(1);
      const categories = await h.shop(store, 'GET', '/categories');
      expect(JSON.stringify(categories.body)).toContain('Hogar');
      expect(JSON.stringify(categories.body)).not.toContain('Vacía');
    });

    it('la configuración pública no expone el RUT ni datos del panel', async () => {
      const store = await h.newStore(await h.newTenant(), { stock: 5 });
      const config = await h.shop(store, 'GET', '/config');
      expect(config.status).toBe(200);
      expect(config.raw).not.toMatch(/rut|tenantId|manualPayments/i);
      expect(config.body).toMatchObject({ currency: 'COP' });
    });
  });
});
