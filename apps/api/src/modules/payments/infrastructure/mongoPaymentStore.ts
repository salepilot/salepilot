import { MongoServerError, type Collection, type Db, type Filter } from 'mongodb';
import type { AttemptStore, IncidentStore, ProviderStore } from '../application/ports.js';
import type { IncidentStatus, PaymentAttempt, PaymentIncident, ProviderRecord } from '../domain/types.js';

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
  return { ...attempt, refundRequestedAt: attempt.refundRequestedAt ?? null };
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

    markRefundRequested: async (tenantId, id, now) =>
      (await attempts.updateOne({ _id: id, tenantId, refundRequestedAt: null }, { $set: { refundRequestedAt: now } })).modifiedCount === 1,

    listPendingByTenant: async (tenantId, limit) => (await attempts.find({ tenantId, status: 'pending' }).limit(limit).toArray()).map(toAttempt),

    listExpired: async (now, limit) =>
      (await attempts.find({ status: 'pending', expiresAt: { $lte: now } }).sort({ expiresAt: 1 }).limit(limit).toArray()).map(toAttempt),
  };
};

const encodeCursor = (at: Date, id: string): string => Buffer.from(JSON.stringify({ at: at.toISOString(), id })).toString('base64url');
const decodeCursor = (raw: string | undefined): { at: Date; id: string } | null => {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (typeof parsed === 'object' && parsed !== null && 'at' in parsed && 'id' in parsed && typeof parsed.at === 'string' && typeof parsed.id === 'string') {
      const at = new Date(parsed.at);
      return Number.isNaN(at.getTime()) ? null : { at, id: parsed.id };
    }
  } catch {
    return null;
  }
  return null;
};

export const createMongoIncidentStore = (db: Db): IncidentStore => {
  const incidents: Collection<PaymentIncident & { _id: string }> = db.collection(INCIDENTS);
  const toIncident = (doc: PaymentIncident & { _id: string }): PaymentIncident => {
    const { _id: _unusedId, ...incident } = doc;
    void _unusedId;
    return incident;
  };

  return {
    record: async (incident) => {
      try {
        await incidents.insertOne({ ...incident, _id: incident.id });
      } catch (error) {
        // Ya estaba registrado: un evento repetido no genera otro incidente.
        if (!(error instanceof MongoServerError && error.code === DUPLICATE_KEY)) throw error;
      }
    },

    find: async (tenantId, id) => {
      const doc = await incidents.findOne({ _id: id, tenantId });
      return doc ? toIncident(doc) : null;
    },

    list: async (tenantId, query) => {
      const filter: Filter<PaymentIncident & { _id: string }> = { tenantId };
      if (query.status) filter.status = query.status;
      const cursor = decodeCursor(query.cursor);
      if (cursor) filter.$or = [{ createdAt: { $lt: cursor.at } }, { createdAt: cursor.at, _id: { $lt: cursor.id } }];
      const docs = await incidents.find(filter).sort({ createdAt: -1, _id: -1 }).limit(query.limit + 1).toArray();
      const page = docs.slice(0, query.limit);
      const last = page.at(-1);
      return { items: page.map(toIncident), next: docs.length > query.limit && last ? encodeCursor(last.createdAt, last._id) : null };
    },

    setStatus: async (tenantId, id, from: readonly IncidentStatus[], to, now) => {
      const set = to === 'resolved' ? { status: to, resolvedAt: now } : { status: to, refundRequestedAt: now };
      return (await incidents.updateOne({ _id: id, tenantId, status: { $in: [...from] } }, { $set: set })).modifiedCount === 1;
    },

    markRefundRequestedByTransaction: async (tenantId, transactionId, now) => {
      await incidents.updateMany({ tenantId, transactionId, status: 'open' }, { $set: { status: 'refund_requested', refundRequestedAt: now } });
    },

    resolveRefundedByTransaction: async (tenantId, transactionId, now) => {
      await incidents.updateMany({ tenantId, transactionId, status: 'refund_requested' }, { $set: { status: 'resolved', resolvedAt: now } });
    },

    unresolvedAlert: async (tenantId, orderId) => {
      const doc = await incidents.findOne(
        { tenantId, orderId, status: { $in: ['open', 'refund_requested'] }, kind: { $in: ['paid_on_cancelled', 'duplicate_payment'] } },
        { sort: { createdAt: -1 } },
      );
      return doc && (doc.kind === 'paid_on_cancelled' || doc.kind === 'duplicate_payment') ? doc.kind : null;
    },
  };
};
