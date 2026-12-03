import { MongoServerError, type Collection, type Db } from 'mongodb';
import { newId } from '../../../shared/ids.js';
import { MFA_POLICY } from '../domain/mfaPolicy.js';
import type { MfaChallengeStore, MfaEventDetail, MfaEventType, MfaRecord, MfaStore } from '../application/mfaPorts.js';

interface MfaDoc {
  _id: string;
  secretEnc: string | null;
  enabledAt: Date | null;
  lastStep: number | null;
  recoveryHashes: string[];
  pending: { secretEnc: string; expiresAt: Date } | null;
}

interface ChallengeDoc {
  _id: string;
  userId: string;
  attempts: number;
  expiresAt: Date;
}

interface EventDoc {
  _id: string;
  userId: string;
  type: MfaEventType;
  at: Date;
  detail?: MfaEventDetail;
}

const COLLECTIONS = { mfa: 'mfa_totp', challenges: 'mfa_challenges', events: 'mfa_events' } as const;
const DUPLICATE_KEY = 11000;

/** El segundo factor es de la persona (identidad global), no de un negocio. Retos y eventos vencen solos por TTL. */
export const ensureMfaIndexes = async (db: Db): Promise<void> => {
  await db.collection(COLLECTIONS.challenges).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection(COLLECTIONS.challenges).createIndex({ userId: 1 });
  await db.collection(COLLECTIONS.events).createIndex({ at: 1 }, { expireAfterSeconds: MFA_POLICY.eventRetentionDays * 86_400 });
  await db.collection(COLLECTIONS.events).createIndex({ userId: 1, at: -1 });
};

const toRecord = (doc: MfaDoc): MfaRecord => ({
  userId: doc._id,
  secretEnc: doc.secretEnc,
  enabledAt: doc.enabledAt,
  lastStep: doc.lastStep,
  recoveryHashes: doc.recoveryHashes,
  pending: doc.pending,
});

export const createMongoMfaStore = (db: Db): MfaStore => {
  const records: Collection<MfaDoc> = db.collection(COLLECTIONS.mfa);
  const events: Collection<EventDoc> = db.collection(COLLECTIONS.events);
  return {
    find: async (userId) => {
      const doc = await records.findOne({ _id: userId });
      return doc ? toRecord(doc) : null;
    },

    savePending: async (userId, pending) => {
      try {
        // Con la cuenta ya activada el filtro no coincide y el `upsert` choca con el `_id`.
        await records.updateOne(
          { _id: userId, enabledAt: null },
          { $set: { pending }, $setOnInsert: { secretEnc: null, lastStep: null, recoveryHashes: [] } },
          { upsert: true },
        );
        return true;
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          return false;
        }
        throw error;
      }
    },

    activate: async (userId, input) => {
      const result = await records.updateOne(
        { _id: userId, enabledAt: null, 'pending.secretEnc': input.secretEnc },
        { $set: { secretEnc: input.secretEnc, enabledAt: input.now, lastStep: input.step, recoveryHashes: input.recoveryHashes, pending: null } },
      );
      return result.modifiedCount === 1;
    },

    consumeTotpStep: async (userId, step) =>
      (await records.updateOne({ _id: userId, $or: [{ lastStep: null }, { lastStep: { $lt: step } }] }, { $set: { lastStep: step } })).modifiedCount === 1,

    consumeRecoveryCode: async (userId, hash) =>
      (await records.updateOne({ _id: userId, recoveryHashes: hash }, { $pull: { recoveryHashes: hash } })).modifiedCount === 1,

    replaceRecoveryCodes: async (userId, hashes) =>
      (await records.updateOne({ _id: userId, enabledAt: { $ne: null } }, { $set: { recoveryHashes: hashes } })).matchedCount === 1,

    reencryptSecret: async (userId, previous, next) => {
      await records.updateOne({ _id: userId, secretEnc: previous }, { $set: { secretEnc: next } });
    },

    remove: async (userId) => {
      await records.deleteOne({ _id: userId });
    },

    recordEvent: async (userId, type, at, detail) => {
      await events.insertOne({ _id: newId('mfe'), userId, type, at, ...(detail ? { detail } : {}) });
    },
  };
};

export const createMongoLoginChallengeStore = (db: Db): MfaChallengeStore => {
  const challenges: Collection<ChallengeDoc> = db.collection(COLLECTIONS.challenges);
  return {
    create: async (record) => {
      await challenges.insertOne({ _id: record.tokenHash, userId: record.userId, attempts: 0, expiresAt: record.expiresAt });
    },
    registerAttempt: async (tokenHash, now, maxAttempts) => {
      const doc = await challenges.findOneAndUpdate(
        { _id: tokenHash, expiresAt: { $gt: now }, attempts: { $lt: maxAttempts } },
        { $inc: { attempts: 1 } },
        { returnDocument: 'after' },
      );
      return doc ? { userId: doc.userId } : null;
    },
    consume: async (tokenHash) => (await challenges.deleteOne({ _id: tokenHash })).deletedCount === 1,
    removeByUser: async (userId) => {
      await challenges.deleteMany({ userId });
    },
  };
};
