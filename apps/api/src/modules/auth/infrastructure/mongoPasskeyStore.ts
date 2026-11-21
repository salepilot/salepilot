import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import { Binary, MongoServerError, type Collection, type Db } from 'mongodb';
import type {
  ChallengeKind,
  ChallengeStore,
  PasskeyAttachment,
  PasskeyRecord,
  PasskeyStore,
} from '../application/identityPorts.js';

interface PasskeyDoc {
  _id: string;
  userId: string;
  credentialId: string;
  publicKey: Binary;
  counter: number;
  transports: string[];
  attachment: PasskeyAttachment | null;
  name: string;
  createdAt: Date;
  lastUsedAt: Date | null;
}

interface ChallengeDoc {
  _id: string;
  kind: ChallengeKind;
  challenge: string;
  userId: string | null;
  expiresAt: Date;
}

const COLLECTIONS = { passkeys: 'passkeys', challenges: 'webauthn_challenges' } as const;
const DUPLICATE_KEY = 11000;

/**
 * Las passkeys son de la persona (identidad global), no de un negocio: no llevan `tenantId`. Se buscan por la
 * credencial (al iniciar sesión) o por la persona (al listar). Los desafíos vencen solos por TTL.
 */
export const ensurePasskeyIndexes = async (db: Db): Promise<void> => {
  await globalCollection(db, COLLECTIONS.passkeys).createIndex({ credentialId: 1 }, { unique: true });
  await globalCollection(db, COLLECTIONS.passkeys).createIndex({ userId: 1, createdAt: 1 });
  await globalCollection(db, COLLECTIONS.challenges).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
};

const toRecord = (doc: PasskeyDoc): PasskeyRecord => ({
  id: doc._id,
  userId: doc.userId,
  credentialId: doc.credentialId,
  publicKey: new Uint8Array(doc.publicKey.buffer),
  counter: doc.counter,
  transports: doc.transports,
  attachment: doc.attachment,
  name: doc.name,
  createdAt: doc.createdAt,
  lastUsedAt: doc.lastUsedAt,
});

export const createMongoPasskeyStore = (db: Db): PasskeyStore => {
  const passkeys: Collection<PasskeyDoc> = globalCollection(db, COLLECTIONS.passkeys);
  return {
    listByUser: async (userId) => (await passkeys.find({ userId }).sort({ createdAt: 1, _id: 1 }).toArray()).map(toRecord),

    countByUser: (userId) => passkeys.countDocuments({ userId }),

    findByCredentialId: async (credentialId) => {
      const doc = await passkeys.findOne({ credentialId });
      return doc ? toRecord(doc) : null;
    },

    insert: async (record) => {
      try {
        await passkeys.insertOne({
          _id: record.id,
          userId: record.userId,
          credentialId: record.credentialId,
          publicKey: new Binary(record.publicKey),
          counter: record.counter,
          transports: record.transports,
          attachment: record.attachment,
          name: record.name,
          createdAt: record.createdAt,
          lastUsedAt: record.lastUsedAt,
        });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          return 'duplicate';
        }
        throw error;
      }
    },

    rename: async (id, userId, name) => {
      const doc = await passkeys.findOneAndUpdate({ _id: id, userId }, { $set: { name } }, { returnDocument: 'after' });
      return doc ? toRecord(doc) : null;
    },

    remove: async (id, userId) => (await passkeys.deleteOne({ _id: id, userId })).deletedCount === 1,

    advanceCounter: async (id, expected, next, now) => {
      const result = await passkeys.updateOne({ _id: id, counter: expected }, { $set: { counter: next, lastUsedAt: now } });
      // `matchedCount`: con contador 0 constante (passkeys sincronizadas) el valor no cambia y aun así es válido.
      return result.matchedCount === 1;
    },
  };
};

export const createMongoChallengeStore = (db: Db): ChallengeStore => {
  const challenges: Collection<ChallengeDoc> = globalCollection(db, COLLECTIONS.challenges);
  return {
    save: async (record) => {
      await challenges.insertOne({
        _id: record.id,
        kind: record.kind,
        challenge: record.challenge,
        userId: record.userId,
        expiresAt: record.expiresAt,
      });
    },

    consume: async (id, kind, now) => {
      // Solo se borra el de este tipo: un desafío de registro no se gasta al presentarlo como de acceso.
      const doc = await challenges.findOneAndDelete({ _id: id, kind });
      if (!doc || doc.expiresAt.getTime() <= now.getTime()) {
        return null;
      }
      return { id: doc._id, kind: doc.kind, challenge: doc.challenge, userId: doc.userId, expiresAt: doc.expiresAt };
    },
  };
};
