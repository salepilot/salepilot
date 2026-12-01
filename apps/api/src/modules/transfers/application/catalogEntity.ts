import { z } from 'zod';
import type { CsvRow, CsvValue } from '../domain/csv.js';
import type { RowIssue } from '../domain/types.js';
import type { EntityTransfer, ImportRecord } from './ports.js';

/** Los mismos encabezados de la plantilla oficial del panel. */
const HEADERS = [
  'product_id', 'title', 'slug', 'description_html', 'status', 'category_id', 'collection_ids', 'tags', 'image_urls',
  'seo_title', 'seo_description', 'track_inventory', 'option_names', 'variant_title', 'sku', 'price_cop',
  'compare_at_price_cop', 'quantity', 'option_values',
] as const;
const VARIANT_COLUMNS: readonly string[] = ['variant_title', 'sku', 'price_cop', 'compare_at_price_cop', 'quantity', 'option_values'];
const INTEGER = /^\d{1,12}$/;

const productSchema = z.object({
  title: z.string(),
  slug: z.string(),
  descriptionHtml: z.string(),
  status: z.enum(['draft', 'active', 'archived']),
  categoryId: z.string().nullable(),
  collectionIds: z.array(z.string()),
  tags: z.array(z.string()),
  images: z.array(z.object({ url: z.string(), altText: z.string() })),
  seoTitle: z.string(),
  seoDescription: z.string(),
  optionNames: z.array(z.string()),
  trackInventory: z.boolean(),
  variants: z.array(
    z.object({
      title: z.string(),
      sku: z.string(),
      priceCop: z.number().int(),
      compareAtPriceCop: z.number().int().nullable(),
      quantity: z.number().int(),
      options: z.array(z.string()),
    }),
  ),
});
export type ImportedProduct = z.infer<typeof productSchema>;

export interface ExportedProduct extends ImportedProduct {
  id: string;
}

export interface CatalogTransferPort {
  /** Cuáles de estos slugs o ids ya son de un producto del negocio. */
  existing(tenantId: string, query: { slugs: readonly string[]; ids: readonly string[] }): Promise<{ slugs: ReadonlySet<string>; ids: ReadonlySet<string> }>;
  /** Las mismas reglas del alta de un producto; devuelve los problemas en lenguaje claro. */
  problems(tenantId: string, product: ImportedProduct): Promise<string[]>;
  /** `false` si el slug ya existía. */
  create(tenantId: string, userId: string, product: ImportedProduct): Promise<boolean>;
  all(tenantId: string, filters: { text?: string; status?: string; categoryId?: string; collectionId?: string }): AsyncIterable<ExportedProduct>;
}

const list = (value: string): string[] =>
  value
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);

const TRUE_VALUES = ['', 'true', '1', 'si', 'sí'];
const FALSE_VALUES = ['false', '0', 'no'];

/** Una fila por variante; las filas con el mismo `slug` son un producto. La importación solo crea: nunca pisa un producto. */
export const createCatalogEntity = (port: CatalogTransferPort): EntityTransfer => ({
  requiredColumns: ['title', 'slug', 'price_cop'],

  validate: async (tenantId, table) => {
    const groups = new Map<string, CsvRow[]>();
    const errors: RowIssue[] = [];
    const warnings: RowIssue[] = [];
    for (const row of table.rows) {
      const slug = row.values['slug'] ?? '';
      if (slug === '') errors.push({ row: row.number, message: 'Falta el slug del producto.' });
      else groups.set(slug, [...(groups.get(slug) ?? []), row]);
    }
    const known = await port.existing(tenantId, {
      slugs: [...groups.keys()],
      ids: [...new Set(table.rows.map((row) => row.values['product_id'] ?? '').filter(Boolean))],
    });

    const records: ImportRecord[] = [];
    let validRows = 0;
    let skippedRows = 0;
    for (const [slug, rows] of groups) {
      const first = rows[0];
      if (!first) continue;
      const value = (column: string): string => first.values[column] ?? '';
      if (known.slugs.has(slug) || known.ids.has(value('product_id'))) {
        skippedRows += rows.length;
        warnings.push({ row: first.number, message: `El producto ${slug} ya existe; se omite (la importación no modifica productos).` });
        continue;
      }
      const rowProblems: RowIssue[] = [];
      for (const row of rows.slice(1)) {
        // Las columnas del producto pueden repetirse o quedar vacías; si traen algo, deben coincidir.
        const differs = HEADERS.find(
          (column) => !VARIANT_COLUMNS.includes(column) && (row.values[column] ?? '') !== '' && row.values[column] !== value(column),
        );
        if (differs) rowProblems.push({ row: row.number, message: `Los datos del producto no coinciden con la fila ${first.number} (${differs}).` });
      }
      for (const row of rows) {
        const messages: string[] = [];
        if (!INTEGER.test(row.values['price_cop'] ?? '')) messages.push('El precio debe ser un entero en pesos, sin decimales.');
        if (row.values['compare_at_price_cop'] && !INTEGER.test(row.values['compare_at_price_cop'])) messages.push('El precio de comparación debe ser un entero en pesos.');
        if (row.values['quantity'] && !INTEGER.test(row.values['quantity'])) messages.push('La cantidad debe ser un entero.');
        if (messages.length > 0) rowProblems.push({ row: row.number, message: messages.join(' ') });
      }
      const tracked = value('track_inventory').toLowerCase();
      if (!TRUE_VALUES.includes(tracked) && !FALSE_VALUES.includes(tracked)) {
        rowProblems.push({ row: first.number, message: 'track_inventory debe ser true o false.' });
      }
      const status = productSchema.shape.status.safeParse(value('status') || 'draft');
      if (!status.success) rowProblems.push({ row: first.number, message: 'El estado debe ser draft, active o archived.' });
      if (rowProblems.length > 0 || !status.success) {
        errors.push(...rowProblems);
        continue;
      }
      const product: ImportedProduct = {
        title: value('title'),
        slug,
        descriptionHtml: value('description_html'),
        status: status.data,
        categoryId: value('category_id') || null,
        collectionIds: list(value('collection_ids')),
        tags: list(value('tags')),
        images: list(value('image_urls')).map((url) => ({ url, altText: value('title') })),
        seoTitle: value('seo_title'),
        seoDescription: value('seo_description'),
        optionNames: list(value('option_names')),
        trackInventory: !FALSE_VALUES.includes(tracked),
        variants: rows.map((row) => ({
          title: row.values['variant_title'] || value('title'),
          sku: row.values['sku'] ?? '',
          priceCop: Number(row.values['price_cop']),
          compareAtPriceCop: row.values['compare_at_price_cop'] ? Number(row.values['compare_at_price_cop']) : null,
          quantity: Number(row.values['quantity'] || 0),
          options: list(row.values['option_values'] ?? ''),
        })),
      };
      const problems = await port.problems(tenantId, product);
      if (problems.length > 0) {
        errors.push({ row: first.number, message: problems.join(' ') });
        continue;
      }
      validRows += rows.length;
      records.push({ rows: rows.length, data: product });
    }
    return { records, validRows, skippedRows, errors, warnings };
  },

  apply: (tenantId, userId, data) => port.create(tenantId, userId, productSchema.parse(data)),

  exportHeaders: HEADERS,
  exportRows: async function* (tenantId, filters): AsyncIterable<CsvValue[]> {
    const query = {
      ...(filters['q'] ? { text: filters['q'] } : {}),
      ...(filters['status'] ? { status: filters['status'] } : {}),
      ...(filters['categoryId'] ? { categoryId: filters['categoryId'] } : {}),
      ...(filters['collectionId'] ? { collectionId: filters['collectionId'] } : {}),
    };
    for await (const product of port.all(tenantId, query)) {
      for (const variant of product.variants) {
        yield [
          product.id, product.title, product.slug, product.descriptionHtml, product.status, product.categoryId,
          product.collectionIds.join('|'), product.tags.join('|'), product.images.map((image) => image.url).join('|'),
          product.seoTitle, product.seoDescription, product.trackInventory, product.optionNames.join('|'), variant.title,
          variant.sku, variant.priceCop, variant.compareAtPriceCop, variant.quantity, variant.options.join('|'),
        ];
      }
    }
  },
});
