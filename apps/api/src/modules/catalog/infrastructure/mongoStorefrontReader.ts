import type { Db, Filter } from 'mongodb';
import { tenantCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import { z } from 'zod';
import type {
  StorefrontCategory,
  StorefrontFacet,
  StorefrontProduct,
  StorefrontQuery,
  StorefrontReader,
} from '../application/storefront.js';
import { normalizeText } from '../domain/rules.js';
import type { CategoryImage, Variant } from '../domain/types.js';

/** Campos del producto que lee la tienda. El resto de la forma la define `mongoProductStore.ts`. */
interface ProductDoc {
  _id: string;
  tenantId: string;
  title: string;
  slug: string;
  descriptionHtml: string;
  status: 'draft' | 'active' | 'archived';
  categoryId: string | null;
  images: Array<{ url: string; altText: string }>;
  seoTitle: string;
  seoDescription: string;
  optionNames: string[];
  variants: Variant[];
  trackInventory: boolean;
  tax?: { kind: 'iva'; applies: boolean; ratePercentage: number } | null;
  createdAt: Date;
  searchText: string;
  /** Precio más bajo entre las variantes (derivado): ordena por precio con índice. */
  minPriceCop?: number;
}

interface CategoryDoc {
  _id: string;
  tenantId: string;
  name: string;
  nameKey: string;
  image: CategoryImage | null;
}

/** La tienda solo vende lo que tiene impuesto definido a mano (un objeto, no `null` ni ausente). */
const HAS_TAX = { $type: 'object' } as const;

const PRODUCTS = 'catalog_products';
const CATEGORIES = 'catalog_categories';
/** PROPUESTA (ajustable): tope de valores de facetas que se calculan por consulta. */
const FACET_VALUE_LIMIT = 200;

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toProduct = (doc: ProductDoc): StorefrontProduct => ({
  id: doc._id,
  slug: doc.slug,
  title: doc.title,
  descriptionHtml: doc.descriptionHtml,
  seoTitle: doc.seoTitle,
  seoDescription: doc.seoDescription,
  categoryId: doc.categoryId,
  images: doc.images,
  optionNames: doc.optionNames,
  variants: doc.variants.map((variant) => ({
    id: variant.id,
    sku: variant.sku,
    title: variant.title,
    priceCop: variant.priceCop,
    compareAtPriceCop: variant.compareAtPriceCop,
    quantity: variant.quantity,
    options: variant.options,
  })),
  trackInventory: doc.trackInventory,
  // Las consultas solo devuelven productos con impuesto definido; el respaldo no se alcanza.
  tax: { applies: doc.tax?.applies ?? false, ratePercentage: doc.tax?.ratePercentage ?? 0 },
  createdAt: doc.createdAt,
});

/** Cursor opaco: la posición del último producto de la página (valor de orden + id). */
const cursorSchema = z.object({ v: z.union([z.string(), z.number()]), id: z.string() });

const encodeCursor = (value: string | number, id: string): string =>
  Buffer.from(JSON.stringify({ v: value, id })).toString('base64url');

const decodeCursor = (raw: string | undefined): { v: string | number; id: string } | null => {
  if (!raw) return null;
  try {
    const parsed = cursorSchema.safeParse(JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

const slugKey = (value: string): string =>
  normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Lectura de la tienda sobre las colecciones del catálogo. Todas las consultas empiezan por `tenantId` y `status`
 * (índices `{ tenantId, status, … }`); la búsqueda de texto se acota primero por negocio, como en el panel.
 */
export const createMongoStorefrontReader = (db: Db): StorefrontReader => {
  const products = tenantCollection<ProductDoc>(db, PRODUCTS);
  const categories = tenantCollection<CategoryDoc>(db, CATEGORIES);

  const baseFilter = (tenantId: string, query: Pick<StorefrontQuery, 'text' | 'categoryId'>): Filter<ProductDoc> => ({
    tenantId,
    status: 'active',
    tax: HAS_TAX,
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.text ? { searchText: { $regex: escapeRegex(query.text) } } : {}),
  });

  const counts = async (tenantId: string): Promise<Map<string, number>> => {
    const grouped = await products
      .forTenant(tenantId)
      .aggregate<{ _id: string; count: number }>([
        { $match: { tenantId, status: 'active', tax: HAS_TAX, categoryId: { $ne: null } } },
        { $group: { _id: '$categoryId', count: { $sum: 1 } } },
      ])
      .toArray();
    return new Map(grouped.map((row) => [row._id, row.count]));
  };

  const toCategory = (doc: CategoryDoc, count: Map<string, number>): StorefrontCategory => ({
    id: doc._id,
    name: doc.name,
    image: doc.image,
    count: count.get(doc._id) ?? 0,
  });

  return {
    listProducts: async (tenantId, query) => {
      const filter = baseFilter(tenantId, query);
      const cursor = decodeCursor(query.cursor);
      const byPrice = query.sort === 'price_asc' || query.sort === 'price_desc';
      const ascending = query.sort === 'price_asc';

      let sort: Record<string, 1 | -1>;
      if (byPrice) {
        sort = ascending ? { minPriceCop: 1, _id: 1 } : { minPriceCop: -1, _id: -1 };
        if (cursor && typeof cursor.v === 'number') {
          const op = ascending ? '$gt' : '$lt';
          filter.$and = [{ $or: [{ minPriceCop: { [op]: cursor.v } }, { minPriceCop: cursor.v, _id: { [op]: cursor.id } }] }];
        }
      } else {
        // `popular` no tiene ventas todavía: se ordena como lo más reciente.
        sort = { createdAt: -1, _id: -1 };
        if (cursor && typeof cursor.v === 'string') {
          const at = new Date(cursor.v);
          filter.$and = [{ $or: [{ createdAt: { $lt: at } }, { createdAt: at, _id: { $lt: cursor.id } }] }];
        }
      }

      const docs = await products.forTenant(tenantId).find(filter).sort(sort).limit(query.limit + 1).toArray();
      const page = docs.slice(0, query.limit);
      const last = page.at(-1);
      const hasMore = docs.length > query.limit && last !== undefined;
      return {
        items: page.map(toProduct),
        next: hasMore ? encodeCursor(byPrice ? (last.minPriceCop ?? 0) : last.createdAt.toISOString(), last._id) : null,
      };
    },

    priceRange: async (tenantId, query) => {
      const [row] = await products
        .forTenant(tenantId)
        .aggregate<{ min: number; max: number }>([
          { $match: baseFilter(tenantId, query) },
          { $group: { _id: null, min: { $min: '$minPriceCop' }, max: { $max: '$minPriceCop' } } },
        ])
        .toArray();
      return { minCop: row?.min ?? 0, maxCop: row?.max ?? 0 };
    },

    facets: async (tenantId, query) => {
      // Un valor se cuenta una vez por producto aunque lo tengan varias de sus variantes (`$setUnion`).
      const rows = await products
        .forTenant(tenantId)
        .aggregate<{ _id: { name: string; value: string }; count: number }>([
          { $match: baseFilter(tenantId, query) },
          {
            $project: {
              opts: {
                $map: {
                  input: { $range: [0, { $size: '$optionNames' }] },
                  as: 'i',
                  in: {
                    name: { $arrayElemAt: ['$optionNames', '$$i'] },
                    values: {
                      $setUnion: [{ $map: { input: '$variants', as: 'v', in: { $arrayElemAt: ['$$v.options', '$$i'] } } }],
                    },
                  },
                },
              },
            },
          },
          { $unwind: '$opts' },
          { $unwind: '$opts.values' },
          { $match: { 'opts.values': { $ne: null } } },
          { $group: { _id: { name: '$opts.name', value: '$opts.values' }, count: { $sum: 1 } } },
          { $sort: { '_id.name': 1, count: -1, '_id.value': 1 } },
          { $limit: FACET_VALUE_LIMIT },
        ])
        .toArray();

      const byName = new Map<string, StorefrontFacet>();
      for (const row of rows) {
        const facet = byName.get(row._id.name) ?? { name: row._id.name, key: slugKey(row._id.name), options: [] };
        facet.options.push({ value: row._id.value, label: row._id.value, count: row.count });
        byName.set(row._id.name, facet);
      }
      return [...byName.values()];
    },

    findBySlug: async (tenantId, slug) => {
      const doc = await products.forTenant(tenantId).findOne({ tenantId, status: 'active', tax: HAS_TAX, slug });
      return doc ? toProduct(doc) : null;
    },

    findById: async (tenantId, id) => {
      const doc = await products.forTenant(tenantId).findOne({ tenantId, status: 'active', tax: HAS_TAX, _id: id });
      return doc ? toProduct(doc) : null;
    },

    findByIds: async (tenantId, ids) => {
      if (ids.length === 0) return [];
      const docs = await products.forTenant(tenantId).find({ tenantId, status: 'active', tax: HAS_TAX, _id: { $in: [...ids] } }).toArray();
      return docs.map(toProduct);
    },

    related: async (tenantId, product, limit) => {
      const filter: Filter<ProductDoc> = {
        tenantId,
        status: 'active',
        tax: HAS_TAX,
        _id: { $ne: product.id },
        ...(product.categoryId ? { categoryId: product.categoryId } : {}),
      };
      const docs = await products.forTenant(tenantId).find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit).toArray();
      return docs.map(toProduct);
    },

    categories: async (tenantId) => {
      const [docs, count] = await Promise.all([
        categories.forTenant(tenantId).find({ tenantId }).sort({ nameKey: 1 }).toArray(),
        counts(tenantId),
      ]);
      return docs.map((doc) => toCategory(doc, count));
    },

    suggest: async (tenantId, text, limit) => {
      const [productDocs, categoryDocs, count] = await Promise.all([
        products
          .forTenant(tenantId)
          .find(baseFilter(tenantId, { text }))
          .sort({ createdAt: -1, _id: -1 })
          .limit(limit)
          .toArray(),
        categories.forTenant(tenantId).find({ tenantId, nameKey: { $regex: escapeRegex(text) } }).sort({ nameKey: 1 }).limit(limit).toArray(),
        counts(tenantId),
      ]);
      return {
        products: productDocs.map(toProduct),
        // Solo categorías con productos visibles, como el listado público.
        categories: categoryDocs.map((doc) => toCategory(doc, count)).filter((category) => category.count > 0),
      };
    },

    hasVisibleProduct: async (tenantId) => {
      const doc = await products.forTenant(tenantId).findOne(
        { tenantId, status: 'active', tax: HAS_TAX, $or: [{ trackInventory: false }, { 'variants.quantity': { $gt: 0 } }] },
        { projection: { _id: 1 } },
      );
      return doc !== null;
    },
  };
};
