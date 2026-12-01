import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import type { components } from '@/shared/api';
import { createCatalogProductInputSchema } from '@/shared/commerce';
import { readImageSize } from '@/shared/media/imageSize';
import { db } from './db';
import { MOCK_TENANT_ID } from './fixtures/jugueteria/constants';
import { toDataUrl } from './storeSettingsHandlers';

/** El servidor simulado no tiene CDN: las imágenes subidas se conservan como `data:` y este esquema las admite. */
const catalogProductInputSchema = createCatalogProductInputSchema({ allowLocalImages: true });

const IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const MOCK_IMAGE_SIZE = { width: 1200, height: 1200 } as const;

/** Texto alternativo por producto (el fixture solo guarda las URL): así el formulario recupera lo que se escribió. */
const imageAlts = new Map<string, string[]>();

/**
 * Impuesto por producto (0.4.5): los productos de ejemplo llevan IVA 19 %; uno creado sin impuesto queda en `null`
 * hasta que se defina (sin él no se puede activar).
 */
const DEFAULT_MOCK_TAX: NonNullable<CatalogProduct['tax']> = { kind: 'iva', applies: true, ratePercentage: 19 };
const taxes = new Map<string, CatalogProduct['tax']>();
const taxOf = (productId: string): CatalogProduct['tax'] => (taxes.has(productId) ? (taxes.get(productId) ?? null) : DEFAULT_MOCK_TAX);

type CatalogProduct = components['schemas']['CatalogProduct'];
type CatalogProductInput = components['schemas']['CatalogProductInput'];
type ProductFixture = (typeof db.products)[number];

const filtersSchema = z.object({
  q: z.string().max(180).default(''),
  status: z.enum(['', 'draft', 'active', 'archived']).default(''),
  categoryId: z.string().default(''),
  collectionId: z.string().default(''),
  cursor: z.string().regex(/^\d+$/).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const bulkUpdateSchema = z.object({
  productIds: z.array(z.string().min(1)).min(1),
  action: z.enum(['activate', 'draft', 'archive']),
});

const inventoryAdjustmentSchema = z.object({
  variantId: z.string().min(1),
  delta: z.number().int().refine((value) => value !== 0),
  reason: z.string().trim().min(3).max(240),
});

const errorResponse = (status: number, code: string, message: string, requestId: string) =>
  HttpResponse.json({ code, message, requestId }, { status });

const parseRequestJson = async (request: Request): Promise<unknown> => {
  try {
    return await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
};

const hasValidTaxonomy = (input: CatalogProductInput): boolean =>
  (!input.categoryId || db.categories.some((category) => category.id === input.categoryId))
  && input.collectionIds.every((id) => db.collections.some((collection) => collection.id === id));

const mapVariant = (variant: ProductFixture['variants'][number]): CatalogProduct['variants'][number] => ({
  id: variant.id,
  title: variant.name,
  sku: variant.sku,
  priceCop: variant.priceCop,
  compareAtPriceCop: variant.compareAtPriceCop ?? null,
  quantity: variant.stock,
  options: Object.values(variant.attributes),
});

const mapProduct = (product: ProductFixture): CatalogProduct => ({
  id: product.id,
  title: product.name,
  slug: product.slug,
  descriptionHtml: product.description,
  status: product.status,
  categoryId: product.categoryId,
  collectionIds: product.collectionIds,
  tags: product.tags,
  images: product.images.map((url, index) => ({ url, altText: imageAlts.get(product.id)?.[index] ?? product.name })),
  seoTitle: product.seoTitle,
  seoDescription: product.seoDescription,
  optionNames: product.optionNames,
  variants: product.variants.map(mapVariant),
  trackInventory: product.trackInventory,
  tax: taxOf(product.id),
  createdAt: product.createdAt,
  updatedAt: product.updatedAt,
});

let productSequence = 0;
let variantSequence = 0;

const createFixture = (
  input: CatalogProductInput,
  id: string,
  existing?: ProductFixture,
): ProductFixture => {
  const variants = input.variants.map((variant) => {
    variantSequence += 1;
    const optionAttributes = variant.options.reduce<Record<string, string>>((attributes, value, index) => {
      attributes[input.optionNames[index] ?? `Opción ${index + 1}`] = value;
      return attributes;
    }, {});
    return {
      // El `id` de una variante existente la conserva; sin `id` se reconoce por SKU (como antes) o se crea una nueva.
      id:
        existing?.variants.find((candidate) => variant.id !== undefined && candidate.id === variant.id)?.id
        ?? existing?.variants.find((candidate) => candidate.sku === variant.sku)?.id
        ?? `var_${variantSequence}`,
      sku: variant.sku,
      name: variant.title,
      price: variant.priceCop,
      priceCop: variant.priceCop,
      ...(variant.compareAtPriceCop !== null
        ? { compareAtPrice: variant.compareAtPriceCop, compareAtPriceCop: variant.compareAtPriceCop }
        : {}),
      stock: variant.quantity,
      attributes: optionAttributes,
    };
  });
  const primaryVariant = variants[0];
  const stock = input.trackInventory ? variants.reduce((total, variant) => total + variant.stock, 0) : 0;

  return {
    id,
    tenantId: existing?.tenantId ?? MOCK_TENANT_ID,
    name: input.title,
    title: input.title,
    slug: input.slug,
    description: input.descriptionHtml,
    category: db.categories.find((category) => category.id === input.categoryId)?.name ?? '',
    price: primaryVariant?.price ?? 0,
    priceCop: primaryVariant?.priceCop ?? 0,
    ...(primaryVariant?.compareAtPrice !== undefined
      ? { compareAtPrice: primaryVariant.compareAtPrice, compareAtPriceCop: primaryVariant.compareAtPriceCop }
      : {}),
    images: input.images.map((image) => image.url),
    inStock: !input.trackInventory || stock > 0,
    stock,
    variants,
    tags: input.tags,
    status: input.status,
    categoryId: input.categoryId,
    collectionIds: input.collectionIds,
    optionNames: input.optionNames,
    trackInventory: input.trackInventory,
    seoTitle: input.seoTitle,
    seoDescription: input.seoDescription,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

/** Importación de catálogo: crea productos sin impuesto (como el API); quien llama ya validó y omitió los existentes. */
export const importCatalogProducts = (inputs: readonly CatalogProductInput[]): number => {
  for (const input of inputs) {
    productSequence += 1;
    const product = createFixture(input, `prod_imp_${Date.now()}_${productSequence}`);
    taxes.set(product.id, null);
    db.products = [product, ...db.products];
  }
  return inputs.length;
};

const filtersForRequest = (request: Request) =>
  filtersSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));

const getFilteredProducts = (request: Request) => {
  const parsedFilters = filtersForRequest(request);
  if (!parsedFilters.success) return parsedFilters;

  const { q, status, categoryId, collectionId } = parsedFilters.data;
  const normalizedQuery = q.trim().toLocaleLowerCase();
  const products = db.products.filter((product) => {
    if (product.tenantId !== MOCK_TENANT_ID) return false;
    if (status && product.status !== status) return false;
    if (categoryId && product.categoryId !== categoryId) return false;
    if (collectionId && !product.collectionIds.includes(collectionId)) return false;
    if (!normalizedQuery) return true;
    return [
      product.name,
      product.slug,
      ...product.tags,
      ...product.variants.map((variant) => variant.sku),
    ].some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
  });
  return { success: true as const, data: { filters: parsedFilters.data, products } };
};

const getProductConflict = (input: CatalogProductInput, ignoredId?: string): string | undefined => {
  const collision = db.products.find((product) => {
    if (product.tenantId !== MOCK_TENANT_ID || product.id === ignoredId) return false;
    return product.slug === input.slug || product.variants.some((variant) =>
      input.variants.some((candidate) => candidate.sku && candidate.sku === variant.sku),
    );
  });
  if (!collision) return undefined;
  return collision.slug === input.slug ? 'slug_taken' : 'sku_taken';
};

export const catalogHandlers = [
  http.get('/api/v1/catalog/products', ({ request }) => {
    const result = getFilteredProducts(request);
    if (!result.success) {
      return errorResponse(422, 'validation_failed', 'Los filtros del catálogo no son válidos.', 'req_catalog_filters');
    }

    const { filters, products } = result.data;
    const offset = Number(filters.cursor ?? 0);
    const items = products.slice(offset, offset + filters.limit).map(mapProduct);
    const nextOffset = offset + items.length;
    return HttpResponse.json({
      items,
      nextCursor: nextOffset < products.length ? String(nextOffset) : null,
      total: products.length,
    });
  }),

  http.get('/api/v1/catalog/products/taxonomy', () => HttpResponse.json({
    categories: db.categories.map(({ id, name }) => ({ id, name })),
    collections: db.collections.map((collection) => ({
      ...collection,
      productCount: db.products.filter((product) =>
        product.tenantId === MOCK_TENANT_ID && product.collectionIds.includes(collection.id),
      ).length,
    })),
  })),

  // POST /catalog/products/images: JPG, PNG o WebP de hasta 2 MB; cualquier otro archivo es 422 `invalid_file`.
  http.post('/api/v1/catalog/products/images', async ({ request }) => {
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!file || typeof file === 'string') {
      return errorResponse(422, 'validation_failed', 'Falta el archivo de la imagen.', 'req_catalog_image');
    }
    if (!IMAGE_TYPES.includes(file.type) || file.size === 0 || file.size > IMAGE_MAX_BYTES) {
      return errorResponse(422, 'invalid_file', 'La imagen debe ser JPG, PNG o WebP de hasta 2 MB.', 'req_catalog_image');
    }
    const [url, size] = await Promise.all([toDataUrl(file), readImageSize(file)]);
    return HttpResponse.json({ url, ...(size ?? MOCK_IMAGE_SIZE) });
  }),

  http.post('/api/v1/catalog/products', async ({ request }) => {
    const body = await parseRequestJson(request);
    const parsed = catalogProductInputSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(422, 'validation_failed', 'Revisa la información del producto.', 'req_catalog_create');
    }
    const conflict = getProductConflict(parsed.data);
    if (conflict) return errorResponse(409, conflict, 'Ya existe un producto con esa dirección o ese SKU.', 'req_catalog_conflict');
    if (!hasValidTaxonomy(parsed.data)) {
      return errorResponse(422, 'invalid_taxonomy', 'La categoría o colección seleccionada no existe.', 'req_catalog_taxonomy');
    }

    productSequence += 1;
    const product = createFixture(parsed.data, `prod_${Date.now()}_${productSequence}`);
    imageAlts.set(product.id, parsed.data.images.map((image) => image.altText));
    taxes.set(product.id, parsed.data.tax ?? null);
    db.products = [product, ...db.products];
    return HttpResponse.json(mapProduct(product), { status: 201 });
  }),

  http.get('/api/v1/catalog/products/:id', ({ params }) => {
    const product = db.products.find((candidate) =>
      candidate.id === params.id && candidate.tenantId === MOCK_TENANT_ID,
    );
    if (!product) return errorResponse(404, 'not_found', 'No encontramos el producto.', 'req_catalog_not_found');
    return HttpResponse.json(mapProduct(product));
  }),

  http.patch('/api/v1/catalog/products/:id', async ({ params, request }) => {
    const body = await parseRequestJson(request);
    const parsed = catalogProductInputSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(422, 'validation_failed', 'Revisa la información del producto.', 'req_catalog_update');
    }
    const existing = db.products.find((product) => product.id === params.id && product.tenantId === MOCK_TENANT_ID);
    if (!existing) return errorResponse(404, 'not_found', 'No encontramos el producto.', 'req_catalog_not_found');
    const conflict = getProductConflict(parsed.data, existing.id);
    if (conflict) return errorResponse(409, conflict, 'Ya existe un producto con esa dirección o ese SKU.', 'req_catalog_conflict');
    if (!hasValidTaxonomy(parsed.data)) {
      return errorResponse(422, 'invalid_taxonomy', 'La categoría o colección seleccionada no existe.', 'req_catalog_taxonomy');
    }

    const updated = createFixture(parsed.data, existing.id, existing);
    imageAlts.set(updated.id, parsed.data.images.map((image) => image.altText));
    if (parsed.data.tax !== undefined) taxes.set(updated.id, parsed.data.tax);
    db.products = db.products.map((product) => product.id === updated.id ? updated : product);
    return HttpResponse.json(mapProduct(updated));
  }),

  http.delete('/api/v1/catalog/products/:id', ({ params }) => {
    const product = db.products.find((candidate) =>
      candidate.id === params.id && candidate.tenantId === MOCK_TENANT_ID,
    );
    if (!product) return errorResponse(404, 'not_found', 'No encontramos el producto.', 'req_catalog_not_found');
    db.products = db.products.filter((candidate) => candidate.id !== product.id);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('/api/v1/catalog/products/bulk', async ({ request }) => {
    const body = await parseRequestJson(request);
    const parsed = bulkUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(422, 'validation_failed', 'Selecciona productos y una acción válida.', 'req_catalog_bulk');
    }
    const productIds = new Set(parsed.data.productIds);
    let updatedCount = 0;
    db.products = db.products.map((product) => {
      if (product.tenantId !== MOCK_TENANT_ID || !productIds.has(product.id)) return product;
      updatedCount += 1;
      const status = parsed.data.action === 'activate'
        ? 'active'
        : parsed.data.action === 'archive' ? 'archived' : 'draft';
      return { ...product, status, updatedAt: new Date().toISOString() };
    });
    return HttpResponse.json({ updatedCount });
  }),

  http.post('/api/v1/catalog/products/:id/inventory-adjustments', async ({ params, request }) => {
    const body = await parseRequestJson(request);
    const parsed = inventoryAdjustmentSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(422, 'validation_failed', 'El ajuste de inventario no es válido.', 'req_catalog_inventory');
    }
    const existing = db.products.find((product) => product.id === params.id && product.tenantId === MOCK_TENANT_ID);
    if (!existing) return errorResponse(404, 'not_found', 'No encontramos el producto.', 'req_catalog_not_found');
    if (!existing.trackInventory) {
      return errorResponse(422, 'inventory_not_tracked', 'Este producto no tiene seguimiento de inventario.', 'req_catalog_inventory');
    }
    const variant = existing.variants.find((candidate) => candidate.id === parsed.data.variantId);
    if (!variant) return errorResponse(404, 'variant_not_found', 'No encontramos la variante.', 'req_catalog_variant');
    if (variant.stock + parsed.data.delta < 0) {
      return errorResponse(422, 'inventory_below_zero', 'El inventario no puede quedar por debajo de cero.', 'req_catalog_inventory');
    }

    const variants = existing.variants.map((candidate) => candidate.id === variant.id
      ? { ...candidate, stock: candidate.stock + parsed.data.delta }
      : candidate);
    const stock = variants.reduce((total, candidate) => total + candidate.stock, 0);
    const updated = { ...existing, variants, stock, inStock: stock > 0, updatedAt: new Date().toISOString() };
    db.products = db.products.map((product) => product.id === updated.id ? updated : product);
    return HttpResponse.json(mapProduct(updated));
  }),

];
