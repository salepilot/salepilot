import type { Collection, Db } from 'mongodb';
import type { CrmDeps } from '../application/useCases.js';

interface LostDoc {
  /** `negocio:conversación`: una marca por conversación. */
  _id: string;
  tenantId: string;
  conversationId: string;
  lostBy: string;
  lostAt: Date;
}

export const createMongoLostStore = (db: Db): CrmDeps['lost'] => {
  const marks: Collection<LostDoc> = db.collection('crm_lost');
  return {
    among: async (tenantId, conversationIds) => {
      const ids = conversationIds.map((conversationId) => `${tenantId}:${conversationId}`);
      const docs = await marks.find({ _id: { $in: ids }, tenantId }).toArray();
      return new Set(docs.map((doc) => doc.conversationId));
    },
    mark: async (tenantId, conversationId, userId, now) => {
      await marks.updateOne(
        { _id: `${tenantId}:${conversationId}` },
        { $setOnInsert: { tenantId, conversationId, lostBy: userId, lostAt: now } },
        { upsert: true },
      );
    },
  };
};
