import type { Db, Filter } from 'mongodb';
import { globalCollection, tenantCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import { MongoServerError } from 'mongodb';
import type { ChannelStore, ConnectSessionStore } from '../application/ports.js';
import { CONNECT_SESSION_KEEP_SECONDS } from '../domain/rules.js';
import type { ChannelRecord, ConnectSessionRecord } from '../domain/types.js';

const CHANNELS = 'channels';
const SESSIONS = 'channel_connect_sessions';
const DUPLICATE_KEY = 11000;

interface ChannelDoc extends ChannelRecord {
  _id: string;
}

interface SessionDoc extends Omit<ConnectSessionRecord, 'stateHash'> {
  _id: string;
  createdAt: Date;
}

export const ensureChannelIndexes = async (db: Db): Promise<void> => {
  const channels = tenantCollection(db, CHANNELS);
  await channels.ensureIndex({ tenantId: 1, type: 1, createdAt: 1 });
  // Excepción documentada: el índice no empieza por `tenantId` porque es la llave de enrutamiento del webhook. Un mismo
  // número, página o cuenta de Instagram no puede estar conectado a dos negocios.
  await channels.ensureIndex({ externalId: 1 }, { unique: true, partialFilterExpression: { externalId: { $type: 'string' } } });
  // Se busca por `_id` (hash del state). Mongo conserva la sesión vencida una hora para distinguir «venció» de «nunca existió».
  await globalCollection(db, SESSIONS).createIndex({ expiresAt: 1 }, { expireAfterSeconds: CONNECT_SESSION_KEEP_SECONDS });
};

const toRecord = (doc: ChannelDoc): ChannelRecord => ({
  id: doc.id,
  tenantId: doc.tenantId,
  type: doc.type,
  name: doc.name,
  status: doc.status,
  statusReason: doc.statusReason,
  externalId: doc.externalId,
  sendId: doc.sendId,
  subscribeId: doc.subscribeId,
  phoneNumber: doc.phoneNumber,
  accountLabel: doc.accountLabel,
  sealedToken: doc.sealedToken,
  connectedBy: doc.connectedBy,
  lastSyncAt: doc.lastSyncAt,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export const createMongoChannelStore = (db: Db): ChannelStore => {
  const channels = tenantCollection<ChannelDoc>(db, CHANNELS);
  return {
    insert: async (record) => {
      try {
        await channels.forTenant(record.tenantId).insertOne({ _id: record.id, ...record });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'duplicate';
        throw error;
      }
    },

    find: async (tenantId, id) => {
      const doc = await channels.forTenant(tenantId).findOne({ _id: id, tenantId });
      return doc ? toRecord(doc) : null;
    },

    list: async (tenantId, query) => {
      const filter: Filter<ChannelDoc> = { tenantId };
      if (query.cursor) filter._id = { $gt: query.cursor };
      const docs = await channels.forTenant(tenantId).find(filter).sort({ _id: 1 }).limit(query.limit + 1).toArray();
      const items = docs.slice(0, query.limit);
      const last = items.at(-1);
      return { items: items.map(toRecord), next: docs.length > query.limit && last ? last._id : null };
    },

    countQuota: (tenantId) => channels.forTenant(tenantId).countDocuments({ tenantId, type: { $ne: 'webchat' } }),

    findFirstOfType: async (tenantId, type) => {
      const doc = await channels.forTenant(tenantId).findOne({ tenantId, type }, { sort: { createdAt: 1 } });
      return doc ? toRecord(doc) : null;
    },

    findByExternalId: async (externalId) => {
      const doc = await channels.crossTenantRead('Webhook: el id externo identifica el canal y, con él, al negocio').findOne({ externalId });
      return doc ? toRecord(doc) : null;
    },

    update: async (tenantId, id, patch, now) => {
      const doc = await channels.forTenant(tenantId).findOneAndUpdate({ _id: id, tenantId }, { $set: { ...patch, updatedAt: now } }, { returnDocument: 'after' });
      return doc ? toRecord(doc) : null;
    },

    flagAttention: async (tenantId, id, reason, now) => {
      await channels.forTenant(tenantId).updateOne({ _id: id, tenantId, status: 'connected' }, { $set: { status: 'needs_attention', statusReason: reason, updatedAt: now } });
    },

    renew: async (tenantId, id, renewal, now) => {
      const doc = await channels.forTenant(tenantId).findOneAndUpdate(
        { _id: id, tenantId },
        { $set: { ...renewal, status: 'connected', statusReason: null, lastSyncAt: now, updatedAt: now } },
        { returnDocument: 'after' },
      );
      return doc ? toRecord(doc) : null;
    },

    remove: async (tenantId, id) => {
      const doc = await channels.forTenant(tenantId).findOneAndDelete({ _id: id, tenantId });
      return doc ? toRecord(doc) : null;
    },
  };
};

export const createMongoConnectSessionStore = (db: Db): ConnectSessionStore => {
  const sessions = globalCollection<SessionDoc>(db, SESSIONS);
  return {
    save: async (record, now) => {
      const { stateHash, ...rest } = record;
      await sessions.insertOne({ _id: stateHash, ...rest, createdAt: now });
    },

    consume: async (stateHash) => {
      const doc = await sessions.findOneAndDelete({ _id: stateHash });
      if (!doc) return null;
      return {
        stateHash: doc._id,
        tenantId: doc.tenantId,
        userId: doc.userId,
        type: doc.type,
        name: doc.name,
        reconnectChannelId: doc.reconnectChannelId,
        expiresAt: doc.expiresAt,
      };
    },
  };
};
