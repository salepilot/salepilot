import { MongoServerError, type Collection, type Db, type Filter } from 'mongodb';
import { newId } from '../../../shared/ids.js';
import type { ImageReferences, ProductFilters, ProductStore } from '../application/ports.js';
import { buildSearchText, collectImageKeys, skuKeysOf } from '../domain/rules.js';
import type { ProductImage, ProductRecord, ProductStatus, ProductTax, Variant } from '../domain/types.js';

interface ProductDoc {
  _id: string;
  tenantId: string;
  title: string;
  slug: string;
  descriptionHtml: string;
  status: ProductStatus;
  categoryId: string | null;
  collectionIds: string[];
  tags: string[];
  images: ProductImage[];
  seoTitle: string;
  seoDescription: string;
  optionNames: string[];
  variants: Variant[];
  trackInventory: boolean;
  /** Impuesto definido a mano; `null` o ausente en productos anteriores a 0.4.5. */
  tax?: ProductTax | null;
  createdAt: Date;
  updatedAt: Date;
  /** Texto normalizado donde busca `q`; derivado, nunca viene del cliente. */
  searchText: string;
  /** Claves de los archivos subidos que usa (galería y descripción); derivado. Evita borrar archivos en uso. */
  imageKeys: string[];
  /** Precio más bajo entre las variantes (derivado): la tienda ordena por precio con índice. */
  minPriceCop?: number;
  /** SKU normalizados; solo existe si el producto tiene alguno (índice único parcial por negocio). */
  skuKeys?: string[];
}

interface InventoryEventDoc {
  _id: string;
  tenantId: string;
  productId: string;
  variantId: string;
  delta: number;
  reason: string;
  quantityAfter: number;
  userId: string;
  at: Date;
  /** Mongo borra el rastro en esta fecha (TTL). */
  purgeAt: Date;
}

const COLLECTIONS = { products: 'catalog_products', inventoryEvents: 'catalog_inventory_events' } as const;
const DUPLICATE_KEY = 11000;
/** PROPUESTA (ajustable): el rastro de ajustes de inventario se conserva 400 días. */
const INVENTORY_EVENT_RETENTION_MS = 400 * 86_400_000;
const SORT_NEWEST = { createdAt: -1, _id: -1 } as const;

export const ensureCatalogProductIndexes = async (db: Db): Promise<void> => {
  const products = db.collection(COLLECTIONS.products);
  // Todos empiezan por tenantId. Los de listado terminan en el orden del cursor (createdAt, _id): sin `sort` en memoria.
  await products.createIndex({ tenantId: 1, slug: 1 }, { unique: true });
  await products.createIndex({ tenantId: 1, skuKeys: 1 }, { unique: true, partialFilterExpression: { skuKeys: { $exists: true } } });
  await products.createIndex({ tenantId: 1, createdAt: -1, _id: -1 });
  await products.createIndex({ tenantId: 1, status: 1, createdAt: -1, _id: -1 });
  await products.createIndex({ tenantId: 1, categoryId: 1, createdAt: -1, _id: -1 });
  // Tienda pública: orden por precio dentro de los productos activos.
  await products.createIndex({ tenantId: 1, status: 1, minPriceCop: 1, _id: 1 });
  await products.createIndex({ tenantId: 1, collectionIds: 1, createdAt: -1, _id: -1 });
  await products.createIndex({ tenantId: 1, imageKeys: 1 });

  const events = db.collection(COLLECTIONS.inventoryEvents);
  await events.createIndex({ tenantId: 1, productId: 1, at: -1 });
  await events.createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 });
};

const toRecord = (doc: ProductDoc): ProductRecord => ({
  id: doc._id,
  tenantId: doc.tenantId,
  title: doc.title,
  slug: doc.slug,
  descriptionHtml: doc.descriptionHtml,
  status: doc.status,
  categoryId: doc.categoryId,
  collectionIds: doc.collectionIds,
  tags: doc.tags,
  images: doc.images,
  seoTitle: doc.seoTitle,
  seoDescription: doc.seoDescription,
  optionNames: doc.optionNames,
  variants: doc.variants,
  trackInventory: doc.trackInventory,
  tax: doc.tax ?? null,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

/** Campos que se guardan al crear o reemplazar; el cliente nunca decide `searchText` ni `skuKeys`. */
const contentOf = (record: ProductRecord) => ({
  title: record.title,
  slug: record.slug,
  descriptionHtml: record.descriptionHtml,
  status: record.status,
  categoryId: record.categoryId,
  collectionIds: record.collectionIds,
  tags: record.tags,
  images: record.images,
  seoTitle: record.seoTitle,
  seoDescription: record.seoDescription,
  optionNames: record.optionNames,
  variants: record.variants,
  trackInventory: record.trackInventory,
  tax: record.tax,
  updatedAt: record.updatedAt,
  searchText: buildSearchText(record),
  minPriceCop: Math.min(...record.variants.map((variant) => variant.priceCop)),
  imageKeys: collectImageKeys(record),
});

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Qué índice único falló: el slug o un SKU (con el SKU en conflicto). */
const conflictOf = (error: unknown): 'slug_taken' | { skuTaken: string | null } | null => {
  if (!(error instanceof MongoServerError) || error.code !== DUPLICATE_KEY) {
    return null;
  }
  const pattern: unknown = error.keyPattern;
  if (typeof pattern === 'object' && pattern !== null && 'slug' in pattern) {
    return 'slug_taken';
  }
  const value: unknown = error.keyValue;
  const sku = typeof value === 'object' && value !== null ? Reflect.get(value, 'skuKeys') : null;
  return { skuTaken: typeof sku === 'string' ? sku : null };
};

const filterFor = (tenantId: string, filters: ProductFilters): Filter<ProductDoc> => ({
  tenantId,
  ...(filters.status ? { status: filters.status } : {}),
  ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
  ...(filters.collectionId ? { collectionIds: filters.collectionId } : {}),
  // La búsqueda se acota por negocio (y por filtros) antes de mirar el texto: nunca recorre otros negocios.
  ...(filters.q ? { searchText: { $regex: escapeRegex(filters.q) } } : {}),
});

export const createMongoProductStore = (db: Db): ProductStore => {
  const products: Collection<ProductDoc> = db.collection(COLLECTIONS.products);
  const events: Collection<InventoryEventDoc> = db.collection(COLLECTIONS.inventoryEvents);

  return {
    insert: async (record) => {
      const skuKeys = skuKeysOf(record);
      try {
        await products.insertOne({
          _id: record.id,
          tenantId: record.tenantId,
          ...contentOf(record),
          createdAt: record.createdAt,
          ...(skuKeys.length > 0 ? { skuKeys } : {}),
        });
        return 'created';
      } catch (error) {
        const conflict = conflictOf(error);
        if (conflict) {
          return conflict;
        }
        throw error;
      }
    },

    find: async (tenantId, id) => {
      const doc = await products.findOne({ tenantId, _id: id });
      return doc ? toRecord(doc) : null;
    },

    findExisting: async (tenantId, { slugs, ids }) =>
      (
        await products
          .find({ tenantId, $or: [{ slug: { $in: [...slugs] } }, { _id: { $in: [...ids] } }] }, { projection: { slug: 1 } })
          .toArray()
      ).map((doc) => ({ id: doc._id, slug: doc.slug })),

    replace: async (record, stock) => {
      const skuKeys = skuKeysOf(record);
      const { variants, ...content } = { ...contentOf(record), ...(skuKeys.length > 0 ? { skuKeys } : {}) };
      // `$literal`: nada de lo que escribió la persona se interpreta como expresión o campo.
      const literals = Object.fromEntries(Object.entries(content).map(([key, value]) => [key, { $literal: value }]));
      // Cantidad guardada ahora mismo para la variante `next` (leída del documento anterior al cambio).
      const stored = {
        $let: {
          vars: { current: { $first: { $filter: { input: '$variants', as: 'saved', cond: { $eq: ['$$saved.id', '$$next.id'] } } } } },
          in: '$$current.quantity',
        },
      };
      const merged = {
        $map: {
          input: { $literal: variants },
          as: 'next',
          in: {
            $mergeObjects: [
              '$$next',
              { quantity: { $cond: [{ $in: ['$$next.id', { $literal: [...stock.keep] }] }, { $ifNull: [stored, '$$next.quantity'] }, '$$next.quantity'] } },
            ],
          },
        },
      };
      const unchanged = stock.expect.map(({ variantId, quantity }) => ({ variants: { $elemMatch: { id: variantId, quantity } } }));
      try {
        const updated = await products.findOneAndUpdate(
          { tenantId: record.tenantId, _id: record.id, ...(unchanged.length > 0 ? { $and: unchanged } : {}) },
          [{ $set: { ...literals, variants: merged } }, ...(skuKeys.length > 0 ? [] : [{ $unset: 'skuKeys' }])],
          { returnDocument: 'after' },
        );
        if (updated) return toRecord(updated);
        return (await products.countDocuments({ tenantId: record.tenantId, _id: record.id })) === 0 ? 'missing' : 'stock_changed';
      } catch (error) {
        const conflict = conflictOf(error);
        if (conflict) {
          return conflict;
        }
        throw error;
      }
    },

    remove: async (tenantId, id) => (await products.deleteOne({ tenantId, _id: id })).deletedCount === 1,

    list: async (tenantId, filters, limit, cursor) => {
      const base = filterFor(tenantId, filters);
      const query: Filter<ProductDoc> = cursor
        ? {
            ...base,
            $or: [
              { createdAt: { $lt: cursor.createdAt } },
              { createdAt: cursor.createdAt, _id: { $lt: cursor.id } },
            ],
          }
        : base;
      // Se pide uno de más para saber si hay otra página sin contar todo.
      const docs = await products.find(query).sort(SORT_NEWEST).limit(limit + 1).toArray();
      const page = docs.slice(0, limit);
      const last = page.at(-1);
      return {
        items: page.map(toRecord),
        next: docs.length > limit && last ? { createdAt: last.createdAt, id: last._id } : null,
      };
    },

    count: (tenantId, filters) => products.countDocuments(filterFor(tenantId, filters)),

    setStatus: async (tenantId, ids, status, now, options) =>
      (
        await products.updateMany(
          {
            tenantId,
            _id: { $in: [...ids] },
            // Activar exige impuesto definido (un objeto, no `null` ni ausente).
            ...(options?.requireTax ? { tax: { $type: 'object' } } : {}),
          },
          { $set: { status, updatedAt: now } },
        )
      ).matchedCount,

    adjustInventory: async (input) => {
      // Atómico: el filtro comprueba el rango del resultado y el `$inc` lo aplica en la misma operación;
      // dos ajustes simultáneos nunca dejan el inventario por debajo de 0.
      const minBefore = Math.max(0, -input.delta);
      const maxBefore = input.maxQuantity - input.delta;
      const updated = await products.findOneAndUpdate(
        {
          tenantId: input.tenantId,
          _id: input.productId,
          variants: { $elemMatch: { id: input.variantId, quantity: { $gte: minBefore, $lte: maxBefore } } },
        },
        { $inc: { 'variants.$.quantity': input.delta }, $set: { updatedAt: input.now } },
        { returnDocument: 'after' },
      );
      if (!updated) {
        const current = await products.findOne({ tenantId: input.tenantId, _id: input.productId }, { projection: { variants: 1 } });
        if (!current) {
          return 'product_missing';
        }
        return current.variants.some((variant) => variant.id === input.variantId) ? 'rejected' : 'variant_missing';
      }
      const after = updated.variants.find((variant) => variant.id === input.variantId);
      await events.insertOne({
        _id: newId('ive'),
        tenantId: input.tenantId,
        productId: input.productId,
        variantId: input.variantId,
        delta: input.delta,
        reason: input.reason,
        quantityAfter: after?.quantity ?? 0,
        userId: input.userId,
        at: input.now,
        purgeAt: new Date(input.now.getTime() + INVENTORY_EVENT_RETENTION_MS),
      });
      return toRecord(updated);
    },

    countByCategory: (tenantId, categoryId) => products.countDocuments({ tenantId, categoryId }),

    removeCollectionFromProducts: async (tenantId, collectionId, now) => {
      await products.updateMany({ tenantId, collectionIds: collectionId }, { $pull: { collectionIds: collectionId }, $set: { updatedAt: now } });
    },

    collectionCounts: async (tenantId) => {
      const rows = await products
        .aggregate<{ _id: string; count: number }>([
          { $match: { tenantId } },
          { $unwind: '$collectionIds' },
          { $group: { _id: '$collectionIds', count: { $sum: 1 } } },
        ])
        .toArray();
      return new Map(rows.map((row) => [row._id, row.count]));
    },
  };
};

/** ¿Siguen en uso unos archivos subidos? Mira la galería y la descripción de los productos y la imagen de las categorías. */
export const createMongoImageReferences = (db: Db): ImageReferences => {
  const products: Collection<ProductDoc> = db.collection(COLLECTIONS.products);
  const categories = db.collection<{ tenantId: string; imageKey?: string }>('catalog_categories');
  return {
    referencedKeys: async (tenantId, keys) => {
      const used = new Set<string>();
      const inProducts = await products.find({ tenantId, imageKeys: { $in: [...keys] } }, { projection: { imageKeys: 1 } }).toArray();
      for (const doc of inProducts) {
        doc.imageKeys.forEach((key) => used.add(key));
      }
      const inCategories = await categories.find({ tenantId, imageKey: { $in: [...keys] } }, { projection: { imageKey: 1 } }).toArray();
      for (const doc of inCategories) {
        if (doc.imageKey) {
          used.add(doc.imageKey);
        }
      }
      return used;
    },
  };
};
