import type { Collection, Db } from 'mongodb';
import type { PolicyVersionStore } from '../application/ports.js';
import type { PolicyVersionRecord } from '../domain/types.js';

interface PolicyVersionDoc extends PolicyVersionRecord {
  _id: string;
}

const COLLECTION = 'store_policy_versions';

export const ensurePolicyVersionIndexes = async (db: Db): Promise<void> => {
  await db.collection(COLLECTION).createIndex({ tenantId: 1, version: -1 }, { unique: true });
};

const toRecord = ({ id, tenantId, version, policies, publishedAt, publishedByName }: PolicyVersionDoc): PolicyVersionRecord => ({
  id,
  tenantId,
  version,
  policies,
  publishedAt,
  publishedByName,
});

export const createMongoPolicyVersionStore = (db: Db): PolicyVersionStore => {
  const versions: Collection<PolicyVersionDoc> = db.collection(COLLECTION);
  return {
    insertIfAbsent: async ({ tenantId, version, ...content }) => {
      await versions.updateOne({ tenantId, version }, { $setOnInsert: { _id: content.id, ...content } }, { upsert: true });
    },
    list: async (tenantId, limit) => (await versions.find({ tenantId }).sort({ version: -1 }).limit(limit).toArray()).map(toRecord),
    find: async (tenantId, id) => {
      const doc = await versions.findOne({ _id: id, tenantId });
      return doc ? toRecord(doc) : null;
    },
  };
};
