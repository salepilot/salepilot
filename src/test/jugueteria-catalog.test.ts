import { describe, expect, it } from 'vitest';
import { categoriesFixture, collectionsFixture, createProductsFixture, productsFixture } from '@/mocks/fixtures';
import { tenantsFixture } from '@/mocks/fixtures/tenants';
import { MOCK_TENANT_ID, MOCK_TENANT_SLUG } from '@/mocks/fixtures/jugueteria/constants';

const active = productsFixture.filter((product) => product.status === 'active');

describe('Catálogo mock de La Juguetería', () => {
  it('es una sola tienda con su slug', () => {
    expect(new Set(productsFixture.map((product) => product.tenantId))).toEqual(new Set([MOCK_TENANT_ID]));
    expect(tenantsFixture[0]).toMatchObject({ id: MOCK_TENANT_ID, slug: MOCK_TENANT_SLUG, name: 'La Juguetería' });
  });

  it('tiene unos 48 productos activos más 4 servicios con cita, y casos de borrador y archivado', () => {
    const services = active.filter((product) => product.tags.includes('servicio'));
    expect(services).toHaveLength(4);
    expect(services.every((product) => !product.trackInventory)).toBe(true);
    expect(active.length - services.length).toBeGreaterThanOrEqual(46);
    expect(active.length - services.length).toBeLessThanOrEqual(50);
    expect(productsFixture.some((product) => product.status === 'draft')).toBe(true);
    expect(productsFixture.some((product) => product.status === 'archived')).toBe(true);
  });

  it('ids, slugs y SKU son únicos', () => {
    const unique = (values: string[]) => new Set(values).size === values.length;
    expect(unique(productsFixture.map((product) => product.id))).toBe(true);
    expect(unique(productsFixture.map((product) => product.slug))).toBe(true);
    expect(unique(productsFixture.flatMap((product) => product.variants.map((variant) => variant.sku)))).toBe(true);
  });

  it('cada producto tiene categoría y colecciones existentes, precios en COP enteros y edad', () => {
    const categoryIds = new Set<string>(categoriesFixture.map((category) => category.id));
    const collectionIds = new Set<string>(collectionsFixture.map((collection) => collection.id));
    for (const product of productsFixture) {
      expect(categoryIds.has(product.categoryId ?? '')).toBe(true);
      expect(product.collectionIds.every((id) => collectionIds.has(id))).toBe(true);
      expect(Number.isInteger(product.priceCop) && product.priceCop > 0).toBe(true);
      if (product.compareAtPriceCop !== undefined) expect(product.compareAtPriceCop).toBeGreaterThan(product.priceCop);
      expect(product.tags.some((tag) => /^edad:(0-2|3-5|6-8|9\+)$/.test(tag))).toBe(true);
    }
  });

  it('las imágenes son URLs https de Pexels', () => {
    for (const url of productsFixture.flatMap((product) => product.images)) {
      expect(url).toMatch(/^https:\/\/images\.pexels\.com\/photos\/\d+\/pexels-photo-\d+\.jpeg\?/);
    }
  });

  it('cubre los casos límite que necesita la tienda', () => {
    expect(active.some((product) => product.stock === 0)).toBe(true);
    expect(active.some((product) => product.stock > 0 && product.stock < 10)).toBe(true);
    expect(active.some((product) => product.compareAtPriceCop !== undefined)).toBe(true);
    expect(active.some((product) => product.images.length === 0)).toBe(true);
    expect(active.some((product) => product.images.length >= 8)).toBe(true);
    expect(active.some((product) => product.name.length > 100)).toBe(true);
    expect(active.some((product) => product.variants.some((variant) => variant.stock === 0) && product.stock > 0)).toBe(true);
    expect(active.some((product) => /<script/i.test(product.description))).toBe(true);
  });

  it('el conteo por categoría solo cuenta productos activos', () => {
    for (const category of categoriesFixture) {
      expect(category.productCount).toBe(active.filter((product) => product.categoryId === category.id).length);
    }
  });

  it('el perfil de rendimiento repite el catálogo sin chocar ids ni slugs', () => {
    const large = createProductsFixture(10);
    expect(large.length).toBe(productsFixture.length * 10);
    expect(new Set(large.map((product) => product.id)).size).toBe(large.length);
    expect(new Set(large.map((product) => product.slug)).size).toBe(large.length);
  });
});
