import type { Collection, Db } from 'mongodb';
import { MongoServerError } from 'mongodb';
import type { CallbackRecord, CallbackStore } from '../application/ports.js';

const CALLBACKS = 'callbacks';
const DUPLICATE_KEY = 11000;

interface CallbackDoc extends CallbackRecord {
  _id: string;
}

export const ensureCallbackIndexes = async (db: Db): Promise<void> => {
  // Una sola solicitud pendiente por conversación: es lo que vuelve idempotente al endpoint aun con dos peticiones a la vez.
  await db.collection(CALLBACKS).createIndex(
    { tenantId: 1, conversationId: 1 },
    { unique: true, partialFilterExpression: { status: 'pending' } },
  );
  await db.collection(CALLBACKS).createIndex({ tenantId: 1, status: 1, preferredAt: 1 });
};

const toRecord = (doc: CallbackDoc): CallbackRecord => ({
  id: doc.id,
  tenantId: doc.tenantId,
  conversationId: doc.conversationId,
  contactName: doc.contactName,
  contactPhone: doc.contactPhone,
  preferredAt: doc.preferredAt,
  notes: doc.notes,
  status: doc.status,
  createdById: doc.createdById,
  createdAt: doc.createdAt,
});

export const createMongoCallbackStore = (db: Db): CallbackStore => {
  const callbacks: Collection<CallbackDoc> = db.collection(CALLBACKS);
  return {
    anonymize: async (tenantId, conversationIds) => {
      await callbacks.updateMany(
        { tenantId, conversationId: { $in: [...conversationIds] } },
        { $set: { contactName: 'Contacto suprimido', contactPhone: '', notes: '' } },
      );
    },
    findPending: async (tenantId, conversationId) => {
      const doc = await callbacks.findOne({ tenantId, conversationId, status: 'pending' });
      return doc ? toRecord(doc) : null;
    },
    insert: async (callback) => {
      try {
        await callbacks.insertOne({ _id: callback.id, ...callback });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'duplicate';
        throw error;
      }
    },
  };
};
