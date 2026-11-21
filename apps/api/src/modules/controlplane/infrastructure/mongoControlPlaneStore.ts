import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import { MongoServerError, type Collection, type Db, type Filter } from 'mongodb';
import type {
  AuditFilter,
  AuditStore,
  CpAccountStore,
  CpSessionStore,
  IdempotencyStore,
  MfaChallengeStore,
} from '../application/ports.js';
import type { AuditEntry, CpAccountRecord, CpSessionRecord, MfaChallengeRecord } from '../domain/types.js';

const DUPLICATE_KEY = 11000;

/** El documento guarda el registro tal cual y repite su `id` como `_id`; leerlo devuelve el registro (con `_id` de más). */
type WithId<T> = T & { _id: string };

const toDoc = <T extends { id: string }>(record: T): WithId<T> => ({ ...record, _id: record.id });

const fromDoc = <T>(doc: WithId<T>): T => doc;

/**
 * Excepción documentada a «todo índice empieza por `tenantId`»: el Control Plane no pertenece a ningún negocio; sus
 * colecciones (`cp_*`) son globales y solo las lee el plano de control.
 */
export const ensureControlPlaneIndexes = async (db: Db): Promise<void> => {
  await globalCollection(db, 'cp_accounts').createIndex({ email: 1 }, { unique: true });
  const sessions = globalCollection(db, 'cp_sessions');
  await sessions.createIndex({ tokenHash: 1 }, { unique: true });
  await sessions.createIndex({ familyId: 1 });
  await sessions.createIndex({ accountId: 1 });
  // Mongo borra la sesión al vencer su familia; una sesión vencida ya no se puede usar de todos modos.
  await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 3600 });
  const challenges = globalCollection(db, 'cp_mfa_challenges');
  await challenges.createIndex({ tokenHash: 1 }, { unique: true });
  await challenges.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 3600 });
  const audit = globalCollection(db, 'cp_audit');
  // `seq` único: es lo que serializa la cadena. Nunca se define un índice TTL en la auditoría.
  await audit.createIndex({ seq: 1 }, { unique: true });
  await audit.createIndex({ 'actor.accountId': 1, seq: -1 });
  await audit.createIndex({ action: 1, seq: -1 });
  await audit.createIndex({ 'resource.tenantId': 1, seq: -1 });
  await audit.createIndex({ at: -1 });
  await globalCollection(db, 'cp_idempotency').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
};

export const createMongoCpAccountStore = (db: Db): CpAccountStore => {
  const accounts: Collection<WithId<CpAccountRecord>> = globalCollection(db, 'cp_accounts');
  return {
    findByEmail: async (email) => {
      const doc = await accounts.findOne({ email });
      return doc ? fromDoc(doc) : null;
    },
    findById: async (id) => {
      const doc = await accounts.findOne({ _id: id });
      return doc ? fromDoc(doc) : null;
    },
    list: async () => (await accounts.find().sort({ createdAt: 1 }).toArray()).map((doc) => fromDoc(doc)),
    insert: async (account) => {
      await accounts.insertOne(toDoc(account));
    },
    setRole: async (id, role, extraPermissions) => {
      const doc = await accounts.findOneAndUpdate(
        { _id: id },
        { $set: { role, extraPermissions: [...extraPermissions] } },
        { returnDocument: 'after' },
      );
      return doc ? fromDoc(doc) : null;
    },
    countActiveSuperAdmins: () => accounts.countDocuments({ role: 'SUPER_ADMIN', disabled: false }),
    consumeTotpStep: async (id, step) => {
      const result = await accounts.updateOne({ _id: id, lastTotpStep: { $lt: step } }, { $set: { lastTotpStep: step } });
      return result.modifiedCount === 1;
    },
  };
};

export const createMongoCpSessionStore = (db: Db): CpSessionStore => {
  const sessions: Collection<WithId<CpSessionRecord>> = globalCollection(db, 'cp_sessions');
  return {
    insert: async (session) => {
      await sessions.insertOne(toDoc(session));
    },
    findByTokenHash: async (tokenHash) => {
      const doc = await sessions.findOne({ tokenHash });
      return doc ? fromDoc(doc) : null;
    },
    markUsed: async (id, now) => {
      const result = await sessions.updateOne({ _id: id, usedAt: null, revokedAt: null }, { $set: { usedAt: now } });
      return result.modifiedCount === 1;
    },
    revokeFamily: async (familyId, now) => {
      await sessions.updateMany({ familyId, revokedAt: null }, { $set: { revokedAt: now } });
    },
    revokeAllForAccount: async (accountId, now) => {
      await sessions.updateMany({ accountId, revokedAt: null }, { $set: { revokedAt: now } });
    },
  };
};

export const createMongoMfaChallengeStore = (db: Db): MfaChallengeStore => {
  const challenges: Collection<WithId<MfaChallengeRecord>> = globalCollection(db, 'cp_mfa_challenges');
  return {
    insert: async (challenge) => {
      await challenges.insertOne(toDoc(challenge));
    },
    registerAttempt: async (tokenHash, now, maxAttempts) => {
      const doc = await challenges.findOneAndUpdate(
        { tokenHash, usedAt: null, expiresAt: { $gt: now }, attempts: { $lt: maxAttempts } },
        { $inc: { attempts: 1 } },
        { returnDocument: 'after' },
      );
      return doc ? fromDoc(doc) : null;
    },
    consume: async (id) => {
      const result = await challenges.updateOne({ _id: id, usedAt: null }, { $set: { usedAt: new Date() } });
      return result.modifiedCount === 1;
    },
  };
};

export const createMongoAuditStore = (db: Db): AuditStore => {
  const audit: Collection<WithId<AuditEntry>> = globalCollection(db, 'cp_audit');
  const filterOf = (filter: AuditFilter, beforeSeq: number | null): Filter<WithId<AuditEntry>> => {
    const query: Filter<WithId<AuditEntry>> = {};
    if (filter.actorId) query['actor.accountId'] = filter.actorId;
    if (filter.action) query.action = filter.action;
    if (filter.resourceType) query['resource.type'] = filter.resourceType;
    if (filter.tenantId) query['resource.tenantId'] = filter.tenantId;
    if (filter.from || filter.to) {
      query.at = { ...(filter.from ? { $gte: filter.from } : {}), ...(filter.to ? { $lte: filter.to } : {}) };
    }
    if (beforeSeq !== null) query.seq = { $lt: beforeSeq };
    return query;
  };
  return {
    last: async () => {
      const doc = await audit.find().sort({ seq: -1 }).limit(1).next();
      return doc ? fromDoc(doc) : null;
    },
    insert: async (entry) => {
      try {
        await audit.insertOne(toDoc(entry));
        return true;
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          return false;
        }
        throw error;
      }
    },
    list: async (filter, beforeSeq, limit) =>
      (await audit.find(filterOf(filter, beforeSeq)).sort({ seq: -1 }).limit(limit).toArray()).map((doc) => fromDoc(doc)),
  };
};

interface IdempotencyDoc {
  _id: string;
  requestHash: string;
  state: 'pending' | 'done';
  statusCode: number | null;
  body: unknown;
  expiresAt: Date;
}

export const createMongoIdempotencyStore = (db: Db): IdempotencyStore => {
  const entries: Collection<IdempotencyDoc> = globalCollection(db, 'cp_idempotency');
  return {
    begin: async (key, requestHash, _now, expiresAt) => {
      try {
        await entries.insertOne({ _id: key, requestHash, state: 'pending', statusCode: null, body: null, expiresAt });
        return { state: 'new' };
      } catch (error) {
        if (!(error instanceof MongoServerError) || error.code !== DUPLICATE_KEY) {
          throw error;
        }
      }
      const existing = await entries.findOne({ _id: key });
      if (existing === null) {
        return { state: 'in_progress' };
      }
      if (existing.requestHash !== requestHash) {
        return { state: 'mismatch' };
      }
      return existing.state === 'done' && existing.statusCode !== null
        ? { state: 'done', statusCode: existing.statusCode, body: existing.body }
        : { state: 'in_progress' };
    },
    complete: async (key, statusCode, body) => {
      await entries.updateOne({ _id: key }, { $set: { state: 'done', statusCode, body } });
    },
    release: async (key) => {
      await entries.deleteOne({ _id: key, state: 'pending' });
    },
  };
};
