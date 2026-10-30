import { beforeEach, describe, expect, it } from 'vitest';
import { apiClient, type CatalogProductInput } from '@/shared/api';
import { db } from '@/mocks/db';
import { CATALOG_CSV_HEADERS, catalogCsvTemplate } from '@/shared/dataTransfer';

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
});

describe('Plantilla CSV del catálogo', () => {
  it('trae los encabezados acordados con el servidor y no trae filas', () => {
    const template = catalogCsvTemplate();
    expect(template.split(',')).toEqual([...CATALOG_CSV_HEADERS]);
    expect(template.split(',')).toEqual(expect.arrayContaining(['title', 'slug', 'sku', 'price_cop', 'quantity']));
    expect(template).not.toContain('\n');
  });
});

describe('Resumen de precio del catálogo', () => {
  const variant = (priceCop: number, quantity: number) => ({ priceCop, quantity });
  const product = (variants: ReturnType<typeof variant>[]) => ({ variants });

  it('marca «desde» solo si las variantes cuestan distinto', async () => {
    const { summarizeCatalogPrice, catalogProductQuantity } = await import('@/features/orders/api/catalogPricing');
    expect(summarizeCatalogPrice(product([variant(5000, 1), variant(3000, 2)]))).toEqual({ amount: 3000, isFrom: true });
    expect(summarizeCatalogPrice(product([variant(3000, 1), variant(3000, 2)]))).toEqual({ amount: 3000, isFrom: false });
    expect(summarizeCatalogPrice(product([]))).toEqual({ amount: 0, isFrom: false });
    expect(catalogProductQuantity(product([variant(1, 2), variant(1, 3)]))).toBe(5);
  });
});
