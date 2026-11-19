import type { Collection, Db, Filter } from 'mongodb';
import { MongoServerError } from 'mongodb';
import type { FulfilmentClaims, IntegrationStore } from '../application/ports.js';
import { CARRIERS, INVOICERS } from '../domain/rules.js';
import type { IntegrationRecord } from '../domain/types.js';

const INTEGRATIONS = 'integrations';
const CLAIMS = 'fulfilment_claims';
const DUPLICATE_KEY = 11000;
/** PROPUESTA (ajustable): un candado de guía o factura que no se libera (el servidor murió) caduca solo a los 2 minutos. */
const CLAIM_SECONDS = 120;

interface IntegrationDoc extends IntegrationRecord {
  _id: string;
}

interface ClaimDoc {
  _id: string;
  tenantId: string;
  orderId: string;
  kind: string;
  expiresAt: Date;
}

export const ensureIntegrationIndexes = async (db: Db): Promise<void> => {
  const integrations = db.collection(INTEGRATIONS);
  await integrations.createIndex({ tenantId: 1, createdAt: 1, _id: 1 });
  // Transportadoras y facturación: una conexión por proveedor y negocio (se reemplazan las credenciales, no se duplica).
  await integrations.createIndex(
    { tenantId: 1, provider: 1 },
    { unique: true, partialFilterExpression: { provider: { $in: [...CARRIERS, ...INVOICERS] } } },
  );
  await db.collection(CLAIMS).createIndex({ tenantId: 1, orderId: 1, kind: 1 }, { unique: true });
  // Excepción documentada: el índice TTL no empieza por `tenantId` (MongoDB exige un solo campo de fecha).
  await db.collection(CLAIMS).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
};

const encodeCursor = (record: IntegrationRecord): string => Buffer.from(JSON.stringify({ t: record.createdAt.getTime(), id: record.id })).toString('base64url');

const decodeCursor = (raw: string | undefined): { t: number; id: string } | null => {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (typeof parsed === 'object' && parsed !== null && 't' in parsed && 'id' in parsed && typeof parsed.t === 'number' && typeof parsed.id === 'string') return { t: parsed.t, id: parsed.id };
  } catch {
    return null;
  }
  return null;
};

const toRecord = (doc: IntegrationDoc): IntegrationRecord => {
  const { _id: id, ...rest } = doc;
  void id;
  return rest;
};

export const createMongoIntegrationStore = (db: Db): IntegrationStore => {
  const integrations: Collection<IntegrationDoc> = db.collection(INTEGRATIONS);
  return {
    insert: async (record) => {
      try {
        await integrations.insertOne({ _id: record.id, ...record });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'duplicate';
        throw error;
      }
    },

    find: async (tenantId, id) => {
      const doc = await integrations.findOne({ _id: id, tenantId });
      return doc ? toRecord(doc) : null;
    },

    list: async (tenantId, query) => {
      const filter: Filter<IntegrationDoc> = { tenantId };
      const cursor = decodeCursor(query.cursor);
      if (cursor) {
        const at = new Date(cursor.t);
        filter.$or = [{ createdAt: { $gt: at } }, { createdAt: at, _id: { $gt: cursor.id } }];
      }
      const docs = await integrations
        .find(filter)
        .sort({ createdAt: 1, _id: 1 })
        .limit(query.limit + 1)
        .toArray();
      const items = docs.slice(0, query.limit).map(toRecord);
      const last = items.at(-1);
      return { items, next: docs.length > query.limit && last ? encodeCursor(last) : null };
    },

    update: async (tenantId, id, patch, now) => {
      const set: Partial<IntegrationDoc> = { updatedAt: now };
      if (patch.name !== undefined) set.name = patch.name;
      if (patch.status !== undefined) set.status = patch.status;
      if (patch.lastErrorCode !== undefined) set.lastErrorCode = patch.lastErrorCode;
      if (patch.lastSyncAt !== undefined) set.lastSyncAt = patch.lastSyncAt;
      if (patch.endpointUrl !== undefined) set.endpointUrl = patch.endpointUrl;
      if (patch.sealed !== undefined) set.sealed = patch.sealed;
      const doc = await integrations.findOneAndUpdate({ _id: id, tenantId }, { $set: set }, { returnDocument: 'after' });
      return doc ? toRecord(doc) : null;
    },

    countActive: (tenantId) => integrations.countDocuments({ tenantId, status: { $ne: 'disconnected' } }),

    // Conectadas o con error (siguen activas): una falla pasajera del proveedor no deja la integración fuera de uso.
    listConnected: async (tenantId, providers) =>
      (await integrations.find({ tenantId, provider: { $in: [...providers] }, status: { $in: ['connected', 'sync_error'] } }).sort({ createdAt: 1, _id: 1 }).toArray()).map(toRecord),
  };
};

export const createMongoFulfilmentClaims = (db: Db): FulfilmentClaims => {
  const claims: Collection<ClaimDoc> = db.collection(CLAIMS);
  const idOf = (tenantId: string, orderId: string, kind: string): string => `${tenantId}:${orderId}:${kind}`;
  return {
    claim: async (tenantId, orderId, kind, now) => {
      // Un candado vencido que el TTL aún no borró se reemplaza; uno vigente impide la segunda petición.
      await claims.deleteOne({ _id: idOf(tenantId, orderId, kind), expiresAt: { $lte: now } });
      try {
        await claims.insertOne({ _id: idOf(tenantId, orderId, kind), tenantId, orderId, kind, expiresAt: new Date(now.getTime() + CLAIM_SECONDS * 1000) });
        return true;
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return false;
        throw error;
      }
    },
    release: async (tenantId, orderId, kind) => {
      await claims.deleteOne({ _id: idOf(tenantId, orderId, kind) });
    },
  };
};
