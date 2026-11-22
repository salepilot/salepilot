import { MongoServerError, type Db } from 'mongodb';
import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { CpFlagStore } from '../application/ports.js';
import type { FlagOverride, FlagRecord } from '../domain/flags.js';

interface FlagDoc {
  _id: string;
  enabled: boolean;
  overrides: FlagOverride[];
  version: number;
  updatedAt: Date;
}

const DUPLICATE_KEY = 11000;

const fromDoc = (doc: FlagDoc): FlagRecord => ({ key: doc._id, enabled: doc.enabled, overrides: doc.overrides, version: doc.version, updatedAt: doc.updatedAt });

/** Banderas globales de la plataforma (`cp_flags`, clave = `_id`). Configuración, no datos de negocio ni de personas. */
export const createMongoFlagStore = (db: Db): CpFlagStore => {
  const flags = globalCollection<FlagDoc>(db, 'cp_flags');
  return {
    list: async () => (await flags.find().toArray()).map(fromDoc),
    get: async (key) => {
      const doc = await flags.findOne({ _id: key });
      return doc ? fromDoc(doc) : null;
    },
    save: async (key, expectedVersion, next, at) => {
      if (expectedVersion === 0) {
        try {
          await flags.insertOne({ _id: key, enabled: next.enabled, overrides: next.overrides, version: 1, updatedAt: at });
          return 'ok';
        } catch (error) {
          if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'conflict';
          throw error;
        }
      }
      const result = await flags.updateOne(
        { _id: key, version: expectedVersion },
        { $set: { enabled: next.enabled, overrides: next.overrides, updatedAt: at }, $inc: { version: 1 } },
      );
      return result.matchedCount === 1 ? 'ok' : 'conflict';
    },
    restore: async (key, afterVersion, previous) => {
      if (previous === null) {
        await flags.deleteOne({ _id: key, version: afterVersion });
        return;
      }
      await flags.updateOne(
        { _id: key, version: afterVersion },
        { $set: { enabled: previous.enabled, overrides: previous.overrides, version: previous.version, updatedAt: previous.updatedAt } },
      );
    },
  };
};
