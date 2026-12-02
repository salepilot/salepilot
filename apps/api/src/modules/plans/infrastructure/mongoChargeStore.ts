import { MongoServerError, type Collection, type Db } from 'mongodb';
import type { BillingCharge, ChargeKind, ChargeStatus, PaidPlanId } from '../domain/billing.js';
import type { BillingInterval } from '../domain/subscription.js';
import type { ChargeStore } from '../application/ports.js';

interface ChargeDoc {
  _id: string;
  tenantId: string;
  kind: ChargeKind;
  planId: PaidPlanId;
  interval: BillingInterval;
  amountCents: number;
  currency: 'COP';
  reference: string;
  url: string;
  status: ChargeStatus;
  transactionId: string | null;
  idempotencyKey: string;
  fingerprint: string;
  expiresAt: Date;
  createdAt: Date;
  resolvedAt: Date | null;
  appliedAt: Date | null;
}

const COLLECTION = 'billing_charges';
const DUPLICATE_KEY = 11000;

export const ensureBillingIndexes = async (db: Db): Promise<void> => {
  const charges = db.collection(COLLECTION);
  await charges.createIndex({ tenantId: 1, idempotencyKey: 1 }, { unique: true });
  // A lo sumo un cobro pendiente por negocio: pedir otro plan o periodo cierra el anterior antes de crear el nuevo.
  await charges.createIndex({ tenantId: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });
  await charges.createIndex({ tenantId: 1, createdAt: -1 });
  // Excepciones documentadas a «todo índice empieza por tenantId»: el webhook no trae sesión y llega al negocio por la referencia
  // (aleatoria y única en la plataforma), y el trabajo de expiración recorre todos los negocios.
  await charges.createIndex({ reference: 1 }, { unique: true });
  await charges.createIndex({ status: 1, expiresAt: 1 }, { partialFilterExpression: { status: 'pending' } });
};

const toCharge = (doc: ChargeDoc): BillingCharge => ({
  id: doc._id,
  tenantId: doc.tenantId,
  kind: doc.kind,
  planId: doc.planId,
  interval: doc.interval,
  amountCents: doc.amountCents,
  currency: doc.currency,
  reference: doc.reference,
  url: doc.url,
  status: doc.status,
  transactionId: doc.transactionId,
  idempotencyKey: doc.idempotencyKey,
  fingerprint: doc.fingerprint,
  expiresAt: doc.expiresAt,
  createdAt: doc.createdAt,
  resolvedAt: doc.resolvedAt,
  appliedAt: doc.appliedAt,
});

export const createMongoChargeStore = (db: Db): ChargeStore => {
  const charges: Collection<ChargeDoc> = db.collection(COLLECTION);
  return {
    insert: async (charge) => {
      try {
        const { id, ...fields } = charge;
        await charges.insertOne({ _id: id, ...fields });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'exists';
        throw error;
      }
    },

    findByKey: async (tenantId, idempotencyKey) => {
      const doc = await charges.findOne({ tenantId, idempotencyKey });
      return doc ? toCharge(doc) : null;
    },

    findPending: async (tenantId) => {
      const doc = await charges.findOne({ tenantId, status: 'pending' });
      return doc ? toCharge(doc) : null;
    },

    findByReference: async (reference) => {
      const doc = await charges.findOne({ reference });
      return doc ? toCharge(doc) : null;
    },

    expire: async (tenantId, id, now) =>
      (await charges.updateOne({ _id: id, tenantId, status: 'pending' }, { $set: { status: 'expired', resolvedAt: now } })).modifiedCount === 1,

    resolve: async (tenantId, id, from, to, transactionId, now) =>
      (await charges.updateOne({ _id: id, tenantId, status: from }, { $set: { status: to, transactionId, resolvedAt: now } })).modifiedCount === 1,

    markApplied: async (tenantId, id, now) => {
      await charges.updateOne({ _id: id, tenantId }, { $set: { appliedAt: now } });
    },

    listExpired: async (now, limit) => (await charges.find({ status: 'pending', expiresAt: { $lte: now } }).limit(limit).toArray()).map(toCharge),

    list: async (tenantId, limit) => (await charges.find({ tenantId }).sort({ createdAt: -1 }).limit(limit).toArray()).map(toCharge),
  };
};
