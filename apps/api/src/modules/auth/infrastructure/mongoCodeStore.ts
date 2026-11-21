import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { Collection, Db } from 'mongodb';
import type { CodeStore } from '../application/otpPorts.js';
import type { CodePurpose, CodeRecord } from '../domain/otpPolicy.js';

interface CodeDoc {
  _id: string;
  email: string;
  purpose: CodePurpose;
  codeHash: string;
  resetTokenHash: string | null;
  attempts: number;
  expiresAt: Date;
  createdAt: Date;
  consumedAt: Date | null;
}

interface RequestDoc {
  email: string;
  at: Date;
  sent: boolean;
}

const COLLECTIONS = { codes: 'auth_codes', requests: 'auth_code_requests' } as const;

/** Las solicitudes se conservan 24 horas: cubren la cuota por hora y el tope diario de correos. */
const REQUEST_RETENTION_SECONDS = 86_400;

export const ensureCodeIndexes = async (db: Db): Promise<void> => {
  const codes = globalCollection(db, COLLECTIONS.codes);
  await codes.createIndex({ email: 1, purpose: 1, createdAt: -1 });
  await codes.createIndex({ resetTokenHash: 1 }, { sparse: true });
  // El código no sirve después de vencer; Mongo lo borra una hora más tarde.
  await codes.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 3600 });
  const requests = globalCollection(db, COLLECTIONS.requests);
  await requests.createIndex({ email: 1, at: 1 });
  await requests.createIndex({ at: 1 }, { expireAfterSeconds: REQUEST_RETENTION_SECONDS });
};

const toRecord = (doc: CodeDoc): CodeRecord => ({
  id: doc._id,
  email: doc.email,
  purpose: doc.purpose,
  codeHash: doc.codeHash,
  resetTokenHash: doc.resetTokenHash,
  attempts: doc.attempts,
  expiresAt: doc.expiresAt,
});

export const createMongoCodeStore = (db: Db): CodeStore => {
  const codes: Collection<CodeDoc> = globalCollection(db, COLLECTIONS.codes);
  const requests: Collection<RequestDoc> = globalCollection(db, COLLECTIONS.requests);

  return {
    requestsSince: async (email, since) => {
      const docs = await requests.find({ email, at: { $gte: since } }).sort({ at: 1 }).toArray();
      return docs.map((doc) => doc.at);
    },

    sentSince: (since) => requests.countDocuments({ sent: true, at: { $gte: since } }),

    recordRequest: async ({ email, at, sent }) => {
      await requests.insertOne({ email, at, sent });
    },

    issueCode: async ({ id, email, purpose, codeHash, resetTokenHash, expiresAt, now }) => {
      await codes.updateMany({ email, purpose, consumedAt: null }, { $set: { consumedAt: now } });
      await codes.insertOne({
        _id: id,
        email,
        purpose,
        codeHash,
        resetTokenHash,
        attempts: 0,
        expiresAt,
        createdAt: now,
        consumedAt: null,
      });
    },

    spendAttempt: async (email, purpose, now, maxAttempts) => {
      // Un solo findOneAndUpdate: el filtro y la suma de intentos son atómicos.
      const doc = await codes.findOneAndUpdate(
        { email, purpose, consumedAt: null, expiresAt: { $gt: now }, attempts: { $lt: maxAttempts } },
        { $inc: { attempts: 1 } },
        { sort: { createdAt: -1 }, returnDocument: 'after' },
      );
      return doc ? toRecord(doc) : null;
    },

    findByResetToken: async (tokenHash, now) => {
      const doc = await codes.findOne({ resetTokenHash: tokenHash, consumedAt: null, expiresAt: { $gt: now } });
      return doc ? toRecord(doc) : null;
    },

    consume: async (id, now) => {
      const result = await codes.updateOne({ _id: id, consumedAt: null }, { $set: { consumedAt: now } });
      return result.modifiedCount === 1;
    },

    invalidateAll: async (email, purpose, now) => {
      await codes.updateMany({ email, purpose, consumedAt: null }, { $set: { consumedAt: now } });
    },
  };
};
