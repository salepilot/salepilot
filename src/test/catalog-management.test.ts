import { beforeEach, describe, expect, it } from 'vitest';
import { apiClient, type CatalogProductInput } from '@/shared/api';
import { db } from '@/mocks/db';
import { catalogCsvTemplate, parseCatalogCsv } from '@/features/orders/api/catalogCsv';

const productInput: CatalogProductInput = {
  title: 'Bolso de prueba',
  slug: 'bolso-de-prueba',
  descriptionHtml: '<p>Descripción de prueba</p>',
  status: 'draft',
  categoryId: 'cat_arte',
  collectionIds: ['col_featured'],
  tags: ['prueba'],
  images: [{ url: 'https://example.com/bolso.jpg', altText: 'Bolso de prueba' }],
  seoTitle: 'Bolso de prueba',
  seoDescription: 'Descripción SEO de prueba.',
  optionNames: ['Color'],
  variants: [{
    title: 'Negro',
    sku: 'BOLSO-PRUEBA-NEGRO',
    priceCop: 50000,
    compareAtPriceCop: null,
    quantity: 4,
    options: ['Negro'],
  }],
  trackInventory: true,
};

describe('Catalog management API', () => {
  beforeEach(() => db.reset());

  it('creates a draft, activates it in bulk, and adjusts its variant inventory', async () => {
    const created = await apiClient.POST('/catalog/products', { body: productInput });
    expect(created.data?.status).toBe('draft');

    const productId = created.data?.id ?? '';
    const variantId = created.data?.variants[0]?.id ?? '';
    const bulkResult = await apiClient.POST('/catalog/products/bulk', {
      body: { productIds: [productId], action: 'activate' },
    });
    expect(bulkResult.data?.updatedCount).toBe(1);

    const adjustment = await apiClient.POST('/catalog/products/{id}/inventory-adjustments', {
      params: { path: { id: productId } },
      body: { variantId, delta: 3, reason: 'Conteo de inventario' },
    });
    expect(adjustment.data?.variants[0]?.quantity).toBe(7);
    expect(db.products.find((product) => product.id === productId)?.status).toBe('active');
  });

  it('exports catalog CSV that the importer parses back into grouped variants', async () => {
    const exported = await apiClient.GET('/catalog/products/export', {
      parseAs: 'text',
      params: { query: { status: 'active' } },
    });
    const csv = exported.data;
    expect(csv).toBeTruthy();

    const products = await parseCatalogCsv(new File([csv ?? ''], 'catalog.csv', { type: 'text/csv' }));
    expect(products.length).toBeGreaterThan(0);
    expect(products.some((product) => product.variants.length > 1)).toBe(true);
  });

  it('reports malformed CSV rows with a structured error', async () => {
    const file = new File(['title,slug\nTest,test'], 'catalog.csv', { type: 'text/csv' });
    await expect(parseCatalogCsv(file)).rejects.toMatchObject({
      reason: 'invalidRow',
      row: 2,
    });
  });
});

describe('Plantilla CSV del catálogo', () => {
  it('trae los encabezados que acepta la importación y no trae filas', async () => {
    const template = catalogCsvTemplate();
    expect(template.split(',')).toEqual(expect.arrayContaining(['title', 'slug', 'sku', 'price_cop', 'quantity']));
    expect(template).not.toContain('\n');
    await expect(parseCatalogCsv(new File([template], 'plantilla.csv', { type: 'text/csv' }))).rejects.toMatchObject({ reason: 'invalidCsv' });
  });
});
