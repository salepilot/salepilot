import { MongoServerError, type Db } from 'mongodb';
import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { CatalogConfig } from '../domain/catalog.js';
import type { CatalogStore, StoredCatalog } from '../application/ports.js';

/** Documento único y global del catálogo de planes (no pertenece a ningún negocio). */
interface CatalogDoc {
  _id: string;
  config: CatalogConfig;
  version: number;
  updatedAt: Date;
  updatedByRole: string;
}

const COLLECTION = 'plan_catalog';
const DOC_ID = 'catalog';
const DUPLICATE_KEY = 11000;

const toStored = (doc: CatalogDoc): StoredCatalog => ({
  config: doc.config,
  version: doc.version,
  updatedAt: doc.updatedAt,
  updatedByRole: doc.updatedByRole,
});

export const createMongoCatalogStore = (db: Db): CatalogStore => {
  const docs = globalCollection<CatalogDoc>(db, COLLECTION);
  return {
    load: async () => {
      const doc = await docs.findOne({ _id: DOC_ID });
      return doc ? toStored(doc) : null;
    },

    save: async (config, meta, expectedVersion) => {
      if (expectedVersion === 0) {
        // Primera edición: gana quien inserte el documento; la otra recibe clave duplicada = conflicto.
        const doc: CatalogDoc = { _id: DOC_ID, config, version: 1, updatedAt: meta.updatedAt, updatedByRole: meta.updatedByRole };
        try {
          await docs.insertOne(doc);
          return toStored(doc);
        } catch (error) {
          if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
            return null;
          }
          throw error;
        }
      }
      const updated = await docs.findOneAndUpdate(
        { _id: DOC_ID, version: expectedVersion },
        { $set: { config, updatedAt: meta.updatedAt, updatedByRole: meta.updatedByRole }, $inc: { version: 1 } },
        { returnDocument: 'after' },
      );
      return updated ? toStored(updated) : null;
    },
  };
};
