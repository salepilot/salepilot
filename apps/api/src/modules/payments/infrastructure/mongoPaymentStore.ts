import { MongoServerError, type Collection, type Db } from 'mongodb';
import type { AttemptStore, IncidentStore, ProviderStore } from '../application/ports.js';
import type { PaymentAttempt, PaymentIncident, ProviderRecord } from '../domain/types.js';

/** Un documento por negocio y pasarela (`_id` = `negocio:pasarela`). Los secretos van cifrados por campo. */
interface ProviderDoc extends ProviderRecord {
  _id: string;
}

interface AttemptDoc extends PaymentAttempt {
  _id: string;
}

const PROVIDERS = 'payment_providers';
const ATTEMPTS = 'payment_attempts';
const INCIDENTS = 'payment_incidents';
const DUPLICATE_KEY = 11000;

export const ensurePaymentIndexes = async (db: Db): Promise<void> => {
  await db.collection(PROVIDERS).createIndex({ tenantId: 1, provider: 1 }, { unique: true });
  // Excepción documentada a «todo índice empieza por tenantId»: la verificación diaria recorre todos los negocios.
  await db.collection(PROVIDERS).createIndex({ status: 1, lastVerifiedAt: 1 });

  const attempts = db.collection(ATTEMPTS);
  await attempts.createIndex({ tenantId: 1, reference: 1 }, { unique: true });
  // Un pedido tiene a lo sumo un intento pendiente: pulsar dos veces o dos peticiones a la vez no generan dos cobros.
  await attempts.createIndex({ tenantId: 1, orderId: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });
  await attempts.createIndex({ tenantId: 1, orderId: 1, createdAt: -1 });
  // Excepción documentada: el trabajo de expiración recorre todos los negocios.
  await attempts.createIndex({ status: 1, expiresAt: 1 });

  // Un mismo problema de una misma transacción se registra una sola vez.
  await db.collection(INCIDENTS).createIndex({ tenantId: 1, transactionId: 1, kind: 1 }, { unique: true });
  await db.collection(INCIDENTS).createIndex({ tenantId: 1, createdAt: -1 });
};

const toProvider = (doc: ProviderDoc): ProviderRecord => {
  const { _id: _unusedId, ...record } = doc;
  void _unusedId;
  return record;
};

const toAttempt = (doc: AttemptDoc): PaymentAttempt => {
  const { _id: _unusedId, ...attempt } = doc;
  void _unusedId;
  return attempt;
};

export const createMongoProviderStore = (db: Db): ProviderStore => {
  const providers: Collection<ProviderDoc> = db.collection(PROVIDERS);
  const idOf = (tenantId: string, provider: string): string => `${tenantId}:${provider}`;

  return {
    find: async (tenantId, provider) => {
      const doc = await providers.findOne({ _id: idOf(tenantId, provider), tenantId });
      return doc ? toProvider(doc) : null;
    },

    upsert: async (record) => {
      // El `_id` sale del filtro al insertar y se conserva al reemplazar.
      await providers.replaceOne({ _id: idOf(record.tenantId, record.provider), tenantId: record.tenantId }, record, { upsert: true });
    },

    setStatus: async (tenantId, provider, status, verifiedAt) => {
      await providers.updateOne({ _id: idOf(tenantId, provider), tenantId }, { $set: { status, lastVerifiedAt: verifiedAt, updatedAt: verifiedAt } });
    },

    remove: async (tenantId, provider) => (await providers.deleteOne({ _id: idOf(tenantId, provider), tenantId })).deletedCount === 1,

    listConnectedOldestFirst: async (limit) =>
      (await providers.find({ status: 'connected' }).sort({ lastVerifiedAt: 1 }).limit(limit).toArray()).map(toProvider),
  };
};

export const createMongoAttemptStore = (db: Db): AttemptStore => {
  const attempts: Collection<AttemptDoc> = db.collection(ATTEMPTS);

  return {
    insert: async (attempt) => {
      try {
        await attempts.insertOne({ ...attempt, _id: attempt.id });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'exists';
        throw error;
      }
    },

    findPendingByOrder: async (tenantId, orderId) => {
      const doc = await attempts.findOne({ tenantId, orderId, status: 'pending' });
      return doc ? toAttempt(doc) : null;
    },

    findByReference: async (tenantId, reference) => {
      const doc = await attempts.findOne({ tenantId, reference });
      return doc ? toAttempt(doc) : null;
    },

    expire: async (tenantId, id, now) =>
      (await attempts.updateOne({ _id: id, tenantId, status: 'pending' }, { $set: { status: 'expired', resolvedAt: now } })).modifiedCount === 1,

    record: async (tenantId, id, status, transactionId, now) => {
      await attempts.updateOne({ _id: id, tenantId }, { $set: { status, transactionId, resolvedAt: now } });
    },

    expirePendingForOrder: async (tenantId, orderId, now, exceptId) => {
      await attempts.updateMany(
        { tenantId, orderId, status: 'pending', ...(exceptId === null ? {} : { _id: { $ne: exceptId } }) },
        { $set: { status: 'expired', resolvedAt: now } },
      );
    },

    listPendingByTenant: async (tenantId, limit) => (await attempts.find({ tenantId, status: 'pending' }).limit(limit).toArray()).map(toAttempt),

    listExpired: async (now, limit) =>
      (await attempts.find({ status: 'pending', expiresAt: { $lte: now } }).sort({ expiresAt: 1 }).limit(limit).toArray()).map(toAttempt),
  };
};

export const createMongoIncidentStore = (db: Db): IncidentStore => {
  const incidents: Collection<PaymentIncident & { _id: string }> = db.collection(INCIDENTS);
  return {
    record: async (incident) => {
      try {
        await incidents.insertOne({ ...incident, _id: incident.id });
      } catch (error) {
        // Ya estaba registrado: un evento repetido no genera otro incidente.
        if (!(error instanceof MongoServerError && error.code === DUPLICATE_KEY)) throw error;
      }
    },
  };
};
