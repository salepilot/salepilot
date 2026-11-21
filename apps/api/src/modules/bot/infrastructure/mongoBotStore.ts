import { MongoServerError, type Db } from 'mongodb';
import { tenantCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { BotConfigStore, Outcome } from '../application/ports.js';
import type { BotConfigRecord, BotConfigVersionRecord } from '../domain/types.js';

const DUPLICATE_KEY = 11000;
const CONFIGS = 'bot_configs';
const VERSIONS = 'bot_config_versions';
const GUIDANCE = 'bot_config_guidance';

/** Una fila por negocio: su `_id` es el `tenantId`, así toda lectura y escritura queda acotada al negocio. */
interface ConfigDoc extends BotConfigRecord {
  _id: string;
}

interface VersionDoc extends BotConfigVersionRecord {
  _id: string;
}

interface GuidanceDoc {
  _id: string;
  tenantId: string;
  userId: string;
  tourCompleted: boolean;
  updatedAt: Date;
}

export const ensureBotIndexes = async (db: Db): Promise<void> => {
  await tenantCollection(db, VERSIONS).ensureIndex({ tenantId: 1, publishedAt: -1 });
  await tenantCollection(db, GUIDANCE).ensureIndex({ tenantId: 1, userId: 1 }, { unique: true });
};

const toRecord = (doc: ConfigDoc): BotConfigRecord => ({
  tenantId: doc.tenantId,
  revision: doc.revision,
  publishedRevision: doc.publishedRevision,
  draft: doc.draft,
  published: doc.published,
  publishedVersionId: doc.publishedVersionId,
  publishedAt: doc.publishedAt,
  status: doc.status,
  statusUpdatedAt: doc.statusUpdatedAt,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const toVersion = (doc: VersionDoc): BotConfigVersionRecord => ({
  id: doc.id,
  tenantId: doc.tenantId,
  config: doc.config,
  publishedAt: doc.publishedAt,
  publishedById: doc.publishedById,
  publishedByName: doc.publishedByName,
});

export const createMongoBotStore = (db: Db): BotConfigStore => {
  const configs = tenantCollection<ConfigDoc>(db, CONFIGS);
  const versions = tenantCollection<VersionDoc>(db, VERSIONS);
  const guidance = tenantCollection<GuidanceDoc>(db, GUIDANCE);

  /** El filtro por versión es el control de concurrencia; sin cambio se distingue «conflicto» de «no existe». */
  const outcome = async (updated: ConfigDoc | null, tenantId: string): Promise<Outcome> => {
    if (updated) return toRecord(updated);
    return (await configs.forTenant(tenantId).countDocuments({ _id: tenantId })) === 0 ? 'missing' : 'conflict';
  };

  /** Se conservan las últimas `keep` versiones: las más antiguas se descartan al superar el tope. */
  const trim = async (tenantId: string, keep: number): Promise<void> => {
    const stale = await versions.forTenant(tenantId).find({ tenantId }, { projection: { _id: 1 } }).sort({ publishedAt: -1, _id: -1 }).skip(keep).toArray();
    if (stale.length > 0) await versions.forTenant(tenantId).deleteMany({ tenantId, _id: { $in: stale.map((doc) => doc._id) } });
  };

  return {
    ensure: async (initial) => {
      // `$setOnInsert` con upsert: si dos peticiones llegan a la vez, una crea la fila y la otra la lee.
      try {
        const doc = await configs.forTenant(initial.tenantId).findOneAndUpdate({ _id: initial.tenantId }, { $setOnInsert: { ...initial } }, { upsert: true, returnDocument: 'after' });
        if (doc) return toRecord(doc);
      } catch (error) {
        // Dos peticiones crearon la fila a la vez: la que perdió la lee.
        if (!(error instanceof MongoServerError && error.code === DUPLICATE_KEY)) throw error;
      }
      const existing = await configs.forTenant(initial.tenantId).findOne({ _id: initial.tenantId });
      if (!existing) throw new Error('No se pudo leer la configuración del bot.');
      return toRecord(existing);
    },

    find: async (tenantId) => {
      const doc = await configs.forTenant(tenantId).findOne({ _id: tenantId });
      return doc ? toRecord(doc) : null;
    },

    saveDraft: async (tenantId, draft, expectedRevision, now) =>
      outcome(
        await configs.forTenant(tenantId).findOneAndUpdate(
          { _id: tenantId, revision: expectedRevision },
          { $set: { draft, updatedAt: now }, $inc: { revision: 1 } },
          { returnDocument: 'after' },
        ),
        tenantId,
      ),

    publish: async (tenantId, expectedRevision, version, keep, now) => {
      const updated = await configs.forTenant(tenantId).findOneAndUpdate(
        { _id: tenantId, revision: expectedRevision },
        { $set: { published: version.config, publishedVersionId: version.id, publishedAt: now, updatedAt: now }, $inc: { revision: 1, publishedRevision: 1 } },
        { returnDocument: 'after' },
      );
      if (updated) {
        await versions.forTenant(tenantId).insertOne({ _id: version.id, ...version });
        await trim(tenantId, keep);
      }
      return outcome(updated, tenantId);
    },

    replaceAndPublish: async (tenantId, config, expectedPublishedRevision, version, keep, now) => {
      const updated = await configs.forTenant(tenantId).findOneAndUpdate(
        expectedPublishedRevision === null ? { _id: tenantId } : { _id: tenantId, publishedRevision: expectedPublishedRevision },
        { $set: { draft: config, published: config, publishedVersionId: version.id, publishedAt: now, updatedAt: now }, $inc: { revision: 1, publishedRevision: 1 } },
        { returnDocument: 'after' },
      );
      if (updated) {
        await versions.forTenant(tenantId).insertOne({ _id: version.id, ...version });
        await trim(tenantId, keep);
      }
      return outcome(updated, tenantId);
    },

    restoreDraft: async (tenantId, draft, expectedRevision, now) =>
      outcome(
        await configs.forTenant(tenantId).findOneAndUpdate(
          { _id: tenantId, revision: expectedRevision },
          { $set: { draft, updatedAt: now }, $inc: { revision: 1 } },
          { returnDocument: 'after' },
        ),
        tenantId,
      ),

    listVersions: async (tenantId) => (await versions.forTenant(tenantId).find({ tenantId }).sort({ publishedAt: -1, _id: -1 }).toArray()).map(toVersion),

    findVersion: async (tenantId, versionId) => {
      const doc = await versions.forTenant(tenantId).findOne({ _id: versionId, tenantId });
      return doc ? toVersion(doc) : null;
    },

    setStatus: async (tenantId, status, now) => {
      const updated = await configs.forTenant(tenantId).findOneAndUpdate({ _id: tenantId }, { $set: { status, statusUpdatedAt: now } }, { returnDocument: 'after' });
      return updated ? toRecord(updated) : 'missing';
    },

    getTourCompleted: async (tenantId, userId) => (await guidance.forTenant(tenantId).findOne({ _id: `${tenantId}:${userId}` }))?.tourCompleted ?? false,

    setTourCompleted: async (tenantId, userId, completed, now) => {
      await guidance.forTenant(tenantId).updateOne({ _id: `${tenantId}:${userId}` }, { $set: { tenantId, userId, tourCompleted: completed, updatedAt: now } }, { upsert: true });
    },
  };
};
