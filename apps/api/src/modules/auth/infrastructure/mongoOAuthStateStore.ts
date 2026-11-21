import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { Collection, Db } from 'mongodb';
import type { OAuthIntent, OAuthStateStore } from '../application/identityPorts.js';

interface OAuthStateDoc {
  _id: string; // SHA-256 del state
  bindingHash: string;
  intent: OAuthIntent;
  userId: string | null;
  codeVerifier: string;
  nonce: string;
  expiresAt: Date;
  createdAt: Date;
}

const COLLECTION = 'oauth_states';

/** Identidad global de la persona (no pertenece a un negocio): no lleva `tenantId`. Mongo borra lo vencido. */
export const ensureOAuthStateIndexes = async (db: Db): Promise<void> => {
  await globalCollection(db, COLLECTION).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
};

export const createMongoOAuthStateStore = (db: Db): OAuthStateStore => {
  const states: Collection<OAuthStateDoc> = globalCollection(db, COLLECTION);
  return {
    save: async (record, now) => {
      await states.insertOne({
        _id: record.stateHash,
        bindingHash: record.bindingHash,
        intent: record.intent,
        userId: record.userId,
        codeVerifier: record.codeVerifier,
        nonce: record.nonce,
        expiresAt: record.expiresAt,
        createdAt: now,
      });
    },

    consume: async (stateHash, now) => {
      // Se borra aunque haya vencido (el TTL de Mongo tarda hasta un minuto): un solo uso en cualquier caso.
      const doc = await states.findOneAndDelete({ _id: stateHash });
      if (!doc || doc.expiresAt.getTime() <= now.getTime()) {
        return null;
      }
      return {
        stateHash: doc._id,
        bindingHash: doc.bindingHash,
        intent: doc.intent,
        userId: doc.userId,
        codeVerifier: doc.codeVerifier,
        nonce: doc.nonce,
        expiresAt: doc.expiresAt,
      };
    },
  };
};
