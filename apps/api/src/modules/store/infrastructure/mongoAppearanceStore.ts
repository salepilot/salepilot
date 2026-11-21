import type { Db } from 'mongodb';
import { tenantCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { AppearanceStore } from '../application/ports.js';
import type { AppearanceVersionRecord, MediaAssetRecord } from '../domain/types.js';
import { toRecord, type StoreSettingsDoc } from './mongoStoreSettingsStore.js';

const SETTINGS = 'store_settings';
const VERSIONS = 'store_appearance_versions';
const MEDIA = 'store_media';
const GUIDANCE = 'store_appearance_guidance';

interface VersionDoc extends AppearanceVersionRecord {
  _id: string;
}

interface MediaDoc extends MediaAssetRecord {
  _id: string;
}

interface GuidanceDoc {
  _id: string;
  tenantId: string;
  userId: string;
  tourCompleted: boolean;
  updatedAt: Date;
}

export const ensureAppearanceIndexes = async (db: Db): Promise<void> => {
  await tenantCollection(db, VERSIONS).ensureIndex({ tenantId: 1, publishedAt: -1 });
  await tenantCollection(db, MEDIA).ensureIndex({ tenantId: 1, createdAt: -1 });
  await tenantCollection(db, GUIDANCE).ensureIndex({ tenantId: 1, userId: 1 }, { unique: true });
};

const toVersion = (doc: VersionDoc): AppearanceVersionRecord => ({
  id: doc.id,
  tenantId: doc.tenantId,
  appearance: doc.appearance,
  publishedAt: doc.publishedAt,
  publishedById: doc.publishedById,
  publishedByName: doc.publishedByName,
});

const toMedia = (doc: MediaDoc): MediaAssetRecord => ({
  id: doc.id,
  tenantId: doc.tenantId,
  url: doc.url,
  fileName: doc.fileName,
  width: doc.width,
  height: doc.height,
  createdAt: doc.createdAt,
});

export const createMongoAppearanceStore = (db: Db): AppearanceStore => {
  const settings = tenantCollection<StoreSettingsDoc>(db, SETTINGS);
  const versions = tenantCollection<VersionDoc>(db, VERSIONS);
  const media = tenantCollection<MediaDoc>(db, MEDIA);
  const guidance = tenantCollection<GuidanceDoc>(db, GUIDANCE);

  /** El filtro por `version` es el control de concurrencia; si no hubo cambio se distingue «conflicto» de «no existe». */
  const outcome = async (updated: StoreSettingsDoc | null, tenantId: string): Promise<ReturnType<typeof toRecord> | 'conflict' | 'missing'> => {
    if (updated) return toRecord(updated);
    return (await settings.forTenant(tenantId).countDocuments({ tenantId })) === 0 ? 'missing' : 'conflict';
  };

  return {
    saveDraft: async (tenantId, appearance, version, now) =>
      outcome(
        await settings.forTenant(tenantId).findOneAndUpdate(
          { tenantId, version },
          { $set: { appearance, updatedAt: now }, $inc: { version: 1 } },
          { returnDocument: 'after' },
        ),
        tenantId,
      ),

    publishDraft: async (tenantId, settingsVersion, version, keep, now) => {
      const updated = await settings.forTenant(tenantId).findOneAndUpdate(
        { tenantId, version: settingsVersion },
        {
          $set: { publishedAppearance: version.appearance, publishedAppearanceVersionId: version.id, updatedAt: now },
          $inc: { version: 1 },
        },
        { returnDocument: 'after' },
      );
      if (updated) {
        await versions.forTenant(tenantId).insertOne({ _id: version.id, ...version });
        // Se conservan las últimas `keep`: la más antigua se descarta al superar el tope.
        const stale = await versions.forTenant(tenantId).find({ tenantId }, { projection: { _id: 1 } }).sort({ publishedAt: -1, _id: -1 }).skip(keep).toArray();
        if (stale.length > 0) {
          await versions.forTenant(tenantId).deleteMany({ tenantId, _id: { $in: stale.map((doc) => doc._id) } });
        }
      }
      return outcome(updated, tenantId);
    },

    listVersions: async (tenantId) =>
      (await versions.forTenant(tenantId).find({ tenantId }).sort({ publishedAt: -1, _id: -1 }).toArray()).map(toVersion),

    findVersion: async (tenantId, versionId) => {
      const doc = await versions.forTenant(tenantId).findOne({ _id: versionId, tenantId });
      return doc ? toVersion(doc) : null;
    },

    restoreDraft: async (tenantId, appearance, version, now) =>
      outcome(
        await settings.forTenant(tenantId).findOneAndUpdate(
          { tenantId, version },
          { $set: { appearance, updatedAt: now }, $inc: { version: 1 } },
          { returnDocument: 'after' },
        ),
        tenantId,
      ),

    addMedia: async (asset) => {
      await media.forTenant(asset.tenantId).insertOne({ _id: asset.id, ...asset });
    },

    listMedia: async (tenantId, limit) =>
      (await media.forTenant(tenantId).find({ tenantId }).sort({ createdAt: -1, _id: -1 }).limit(limit).toArray()).map(toMedia),

    setRutFile: async (tenantId, file, now) => {
      const updated = await settings.forTenant(tenantId).findOneAndUpdate(
        { tenantId },
        // No sube `version`: el panel sube el RUT justo antes de guardar y enviaría una versión vieja (409).
        { $set: { rutFile: file, updatedAt: now } },
        { returnDocument: 'after' },
      );
      return updated ? toRecord(updated) : 'missing';
    },

    getTourCompleted: async (tenantId, userId) =>
      (await guidance.forTenant(tenantId).findOne({ _id: `${tenantId}:${userId}` }))?.tourCompleted ?? false,

    setTourCompleted: async (tenantId, userId, completed, now) => {
      await guidance.forTenant(tenantId).updateOne(
        { _id: `${tenantId}:${userId}` },
        { $set: { tenantId, userId, tourCompleted: completed, updatedAt: now } },
        { upsert: true },
      );
    },
  };
};
