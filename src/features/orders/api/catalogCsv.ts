/* eslint-disable i18next/no-literal-string -- CSV headers and parser error codes are data-format identifiers. */
import Papa from 'papaparse';
import { z } from 'zod';
import type { CatalogProductInput } from '@/shared/api';
import { CATALOG_MAX_IMPORT_BYTES, CATALOG_PRODUCT_STATUS } from './catalog.constants';

const csvFileSchema = z.object({
  name: z.string().regex(/\.csv$/i),
  size: z.number().int().positive().max(CATALOG_MAX_IMPORT_BYTES),
});

const csvRowSchema = z.object({
  product_id: z.string(),
  title: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description_html: z.string().max(20_000),
  status: z.enum([
    CATALOG_PRODUCT_STATUS.draft,
    CATALOG_PRODUCT_STATUS.active,
    CATALOG_PRODUCT_STATUS.archived,
  ]),
  category_id: z.string(),
  collection_ids: z.string(),
  tags: z.string(),
  image_urls: z.string(),
  seo_title: z.string().max(70),
  seo_description: z.string().max(320),
  track_inventory: z.enum(['true', 'false']),
  option_names: z.string(),
  variant_title: z.string().trim().min(1).max(100),
  sku: z.string().max(100),
  price_cop: z.string().regex(/^\d+$/).transform(Number),
  compare_at_price_cop: z.string().transform((value) => value.trim() === '' ? null : Number(value))
    .pipe(z.number().int().min(0).nullable()),
  quantity: z.string().regex(/^\d+$/).transform(Number),
  option_values: z.string(),
});

const splitList = (value: string): string[] =>
  value.split('|').map((item) => item.trim()).filter(Boolean);

/** Plantilla oficial: solo los encabezados que acepta la importación, en el mismo orden. */
export const catalogCsvTemplate = (): string => Object.keys(csvRowSchema.shape).join(',');

export class CatalogCsvError extends Error {
  constructor(
    readonly reason: 'invalidFile' | 'invalidCsv' | 'invalidRow' | 'inconsistentProduct' | 'duplicateSku',
    readonly row?: number,
  ) {
    super(reason);
    this.name = 'CatalogCsvError';
  }
}

export const parseCatalogCsv = async (file: File): Promise<CatalogProductInput[]> => {
  if (!csvFileSchema.safeParse({ name: file.name, size: file.size }).success) {
    throw new CatalogCsvError('invalidFile');
  }

  const parsedRows = await new Promise<Record<string, string>[]>((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (header) => header.trim().toLowerCase(),
      complete: (result) => {
        if (result.errors.length > 0) {
          reject(new CatalogCsvError('invalidCsv'));
          return;
        }
        resolve(result.data);
      },
      error: () => reject(new CatalogCsvError('invalidCsv')),
    });
  });

  if (parsedRows.length === 0) throw new CatalogCsvError('invalidCsv');

  const products = new Map<string, { input: CatalogProductInput; variantSkus: Set<string>; productId: string }>();
  for (const [index, rawRow] of parsedRows.entries()) {
    const parsedRow = csvRowSchema.safeParse(rawRow);
    if (!parsedRow.success) throw new CatalogCsvError('invalidRow', index + 2);
    const row = parsedRow.data;
    const optionNames = splitList(row.option_names);
    const options = splitList(row.option_values);
    const images = splitList(row.image_urls).map((url) => ({ url, altText: row.title }));
    const sharedProduct: CatalogProductInput = {
      title: row.title,
      slug: row.slug,
      descriptionHtml: row.description_html,
      status: row.status,
      categoryId: row.category_id || null,
      collectionIds: splitList(row.collection_ids),
      tags: splitList(row.tags),
      images,
      seoTitle: row.seo_title,
      seoDescription: row.seo_description,
      optionNames,
      variants: [{
        title: row.variant_title,
        sku: row.sku,
        priceCop: row.price_cop,
        compareAtPriceCop: row.compare_at_price_cop,
        quantity: row.quantity,
        options,
      }],
      trackInventory: row.track_inventory === 'true',
    };
    const existing = products.get(row.slug);
    if (existing) {
      const currentDetails = {
        ...existing.input,
        variants: undefined,
      };
      const nextDetails = {
        ...sharedProduct,
        variants: undefined,
      };
      if (JSON.stringify(currentDetails) !== JSON.stringify(nextDetails) || existing.productId !== row.product_id) {
        throw new CatalogCsvError('inconsistentProduct', index + 2);
      }
      if (row.sku && existing.variantSkus.has(row.sku)) throw new CatalogCsvError('duplicateSku', index + 2);
      existing.input.variants.push(...sharedProduct.variants);
      existing.variantSkus.add(row.sku);
      continue;
    }

    products.set(row.slug, {
      input: sharedProduct,
      variantSkus: new Set(row.sku ? [row.sku] : []),
      productId: row.product_id,
    });
  }

  return Array.from(products.values(), ({ input }) => input);
};
