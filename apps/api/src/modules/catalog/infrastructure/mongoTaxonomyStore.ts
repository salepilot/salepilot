import { MongoServerError, type Db } from 'mongodb';
import { tenantCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { TaxonomyStore } from '../application/ports.js';
import { imageKeyOf, normalizeText } from '../domain/rules.js';
import type { CategoryImage, CategoryRecord, CollectionRecord } from '../domain/types.js';

interface CategoryDoc {
  _id: string;
  tenantId: string;
  name: string;
  /** Nombre normalizado: la unicidad por negocio no distingue mayúsculas ni tildes. */
  nameKey: string;
  image: CategoryImage | null;
  /** Clave del archivo subido que usa la imagen (derivado); evita borrarlo mientras se usa. */
  imageKey?: string;
}

interface CollectionDoc {
  _id: string;
  tenantId: string;
  name: string;
  nameKey: string;
}

const COLLECTIONS = { categories: 'catalog_categories', collections: 'catalog_collections' } as const;
const DUPLICATE_KEY = 11000;

export const ensureCatalogTaxonomyIndexes = async (db: Db): Promise<void> => {
  await tenantCollection(db, COLLECTIONS.categories).ensureIndex({ tenantId: 1, nameKey: 1 }, { unique: true });
  await tenantCollection(db, COLLECTIONS.categories).ensureIndex({ tenantId: 1, imageKey: 1 });
  await tenantCollection(db, COLLECTIONS.collections).ensureIndex({ tenantId: 1, nameKey: 1 }, { unique: true });
};

const imageKeyField = (image: CategoryImage | null): { imageKey?: string } => {
  const key = image ? imageKeyOf(image.url) : null;
  return key === null ? {} : { imageKey: key };
};

const isDuplicate = (error: unknown): boolean => error instanceof MongoServerError && error.code === DUPLICATE_KEY;

const toCategory = (doc: CategoryDoc): CategoryRecord => ({
  id: doc._id,
  tenantId: doc.tenantId,
  name: doc.name,
  image: doc.image,
});

const toCollection = (doc: CollectionDoc): CollectionRecord => ({ id: doc._id, tenantId: doc.tenantId, name: doc.name });

export const createMongoTaxonomyStore = (db: Db): TaxonomyStore => {
  const categories = tenantCollection<CategoryDoc>(db, COLLECTIONS.categories);
  const collections = tenantCollection<CollectionDoc>(db, COLLECTIONS.collections);

  return {
    listCategories: async (tenantId) =>
      (await categories.forTenant(tenantId).find({ tenantId }).sort({ nameKey: 1 }).toArray()).map(toCategory),

    listCollections: async (tenantId) =>
      (await collections.forTenant(tenantId).find({ tenantId }).sort({ nameKey: 1 }).toArray()).map(toCollection),

    findCategory: async (tenantId, id) => {
      const doc = await categories.forTenant(tenantId).findOne({ tenantId, _id: id });
      return doc ? toCategory(doc) : null;
    },

    findCollection: async (tenantId, id) => {
      const doc = await collections.forTenant(tenantId).findOne({ tenantId, _id: id });
      return doc ? toCollection(doc) : null;
    },

    countCollections: (tenantId, ids) => collections.forTenant(tenantId).countDocuments({ tenantId, _id: { $in: [...ids] } }),

    insertCategory: async (record) => {
      try {
        await categories.forTenant(record.tenantId).insertOne({
          _id: record.id,
          tenantId: record.tenantId,
          name: record.name,
          nameKey: normalizeText(record.name),
          image: record.image,
          ...imageKeyField(record.image),
        });
        return 'created';
      } catch (error) {
        if (isDuplicate(error)) {
          return 'name_taken';
        }
        throw error;
      }
    },

    updateCategory: async (record) => {
      try {
        const imageKey = record.image ? imageKeyOf(record.image.url) : null;
        const result = await categories.forTenant(record.tenantId).updateOne(
          { tenantId: record.tenantId, _id: record.id },
          imageKey === null
            ? { $set: { name: record.name, nameKey: normalizeText(record.name), image: record.image }, $unset: { imageKey: '' } }
            : { $set: { name: record.name, nameKey: normalizeText(record.name), image: record.image, imageKey } },
        );
        return result.matchedCount === 1;
      } catch (error) {
        if (isDuplicate(error)) {
          return 'name_taken';
        }
        throw error;
      }
    },

    deleteCategory: async (tenantId, id) => (await categories.forTenant(tenantId).deleteOne({ tenantId, _id: id })).deletedCount === 1,

    insertCollection: async (record) => {
      try {
        await collections.forTenant(record.tenantId).insertOne({
          _id: record.id,
          tenantId: record.tenantId,
          name: record.name,
          nameKey: normalizeText(record.name),
        });
        return 'created';
      } catch (error) {
        if (isDuplicate(error)) {
          return 'name_taken';
        }
        throw error;
      }
    },

    updateCollection: async (record) => {
      try {
        const result = await collections.forTenant(record.tenantId).updateOne(
          { tenantId: record.tenantId, _id: record.id },
          { $set: { name: record.name, nameKey: normalizeText(record.name) } },
        );
        return result.matchedCount === 1;
      } catch (error) {
        if (isDuplicate(error)) {
          return 'name_taken';
        }
        throw error;
      }
    },

    deleteCollection: async (tenantId, id) => (await collections.forTenant(tenantId).deleteOne({ tenantId, _id: id })).deletedCount === 1,
  };
};
