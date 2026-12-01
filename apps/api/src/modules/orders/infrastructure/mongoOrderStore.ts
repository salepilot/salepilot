import { MongoServerError, type Collection, type Db, type Filter } from 'mongodb';
import type { OrderStore } from '../application/ports.js';
import { ORDER_LIMITS, UNPAID_PAYMENT_STATUSES, countsForTotals, spentOf } from '../domain/rules.js';
import { PAYMENT_METHOD_KINDS, type OrderFilter, type OrderRecord } from '../domain/types.js';

interface OrderDoc extends OrderRecord {
  _id: string;
  /** Nombre y teléfono normalizados para buscar; se vacía al suprimir al contacto. */
  searchText: string;
}

const COLLECTION = 'orders';
const COUNTERS = 'counters';
const DUPLICATE_KEY = 11000;

export const ensureOrderIndexes = async (db: Db): Promise<void> => {
  const orders = db.collection(COLLECTION);
  await orders.createIndex({ tenantId: 1, checkoutId: 1 }, { unique: true });
  await orders.createIndex({ tenantId: 1, orderNumber: 1 }, { unique: true });
  await orders.createIndex({ tenantId: 1, createdAt: -1, _id: -1 });
  await orders.createIndex({ tenantId: 1, contactId: 1, createdAt: -1 });
  await orders.createIndex({ tenantId: 1, orderStatus: 1, createdAt: -1 });
  // Excepción documentada: el trabajo de pedidos sin pago recorre todos los negocios; el filtro parcial lo mantiene pequeño.
  await orders.createIndex({ createdAt: 1 }, { partialFilterExpression: { orderStatus: 'pending_confirmation' } });
};

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toRecord = (doc: OrderDoc): OrderRecord => {
  const { _id: _unusedId, searchText: _unusedSearch, ...record } = doc;
  void _unusedId;
  void _unusedSearch;
  // Los pedidos anteriores a B13 no traen la referencia de pago.
  return { ...record, paymentReference: record.paymentReference ?? null, refundedCop: record.refundedCop ?? 0, shipment: record.shipment ?? null, invoice: record.invoice ?? null };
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

export const createMongoOrderStore = (db: Db): OrderStore => {
  const orders: Collection<OrderDoc> = db.collection(COLLECTION);
  const counters: Collection<{ _id: string; seq: number }> = db.collection(COUNTERS);

  return {
    insert: async (order) => {
      try {
        await orders.insertOne({ ...order, _id: order.id, searchText: normalize(`${order.orderNumber} ${order.contactName} ${order.contactPhone}`) });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'exists';
        throw error;
      }
    },

    existingNumbers: async (tenantId, numbers) =>
      (await orders.find({ tenantId, orderNumber: { $in: [...numbers] } }, { projection: { orderNumber: 1 } }).toArray()).map((doc) => doc.orderNumber),

    // Contador atómico por negocio. Excepción documentada a «índices por tenantId»: el `_id` ya lleva el negocio.
    nextSequence: async (tenantId) => {
      const doc = await counters.findOneAndUpdate({ _id: `${tenantId}:orders` }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
      return doc?.seq ?? 1;
    },

    findById: async (tenantId, id) => {
      const doc = await orders.findOne({ _id: id, tenantId });
      return doc ? toRecord(doc) : null;
    },

    findByCheckout: async (tenantId, checkoutId) => {
      const doc = await orders.findOne({ tenantId, checkoutId });
      return doc ? toRecord(doc) : null;
    },

    list: async (tenantId, filter: OrderFilter, query) => {
      const mongoFilter: Filter<OrderDoc> = { tenantId };
      if (filter.status) mongoFilter.orderStatus = filter.status;
      if (filter.paymentStatus) mongoFilter.paymentStatus = filter.paymentStatus;
      if (filter.contactId) mongoFilter.contactId = filter.contactId;
      if (filter.text) mongoFilter.searchText = { $regex: escapeRegex(normalize(filter.text)) };
      const cursor = decodeCursor(query.cursor);
      if (cursor) mongoFilter.$or = [{ createdAt: { $lt: cursor.at } }, { createdAt: cursor.at, _id: { $lt: cursor.id } }];
      const docs = await orders.find(mongoFilter).sort({ createdAt: -1, _id: -1 }).limit(query.limit + 1).toArray();
      const page = docs.slice(0, query.limit);
      const last = page.at(-1);
      return { items: page.map(toRecord), next: docs.length > query.limit && last ? encodeCursor(last.createdAt, last._id) : null };
    },

    transition: async (tenantId, id, from, patch) => {
      const set: Partial<OrderDoc> = { orderStatus: patch.orderStatus };
      if (patch.cancelReason !== undefined) set.cancelReason = patch.cancelReason;
      if (patch.trackingNumber !== undefined) set.trackingNumber = patch.trackingNumber;
      if (patch.carrier !== undefined) set.carrier = patch.carrier;
      const doc = await orders.findOneAndUpdate({ _id: id, tenantId, orderStatus: from }, { $set: set }, { returnDocument: 'after' });
      return doc ? toRecord(doc) : null;
    },

    applyPayment: async (tenantId, id, patch) => {
      const filter: Filter<OrderDoc> = { _id: id, tenantId, paymentStatus: { $in: [...patch.from] } };
      if (patch.requireReference !== undefined) filter.paymentReference = patch.requireReference;
      const set: Partial<OrderDoc> = { paymentStatus: patch.paymentStatus };
      if (patch.paidAt !== undefined) set.paidAt = patch.paidAt;
      if (patch.paymentReference !== undefined) set.paymentReference = patch.paymentReference;
      if (patch.paymentMethodKind !== undefined) set.paymentMethodKind = patch.paymentMethodKind;
      // Devuelto por completo: `refundedCop` toma el total del propio documento (aggregation pipeline, sin JavaScript).
      const update = patch.refundedToTotal ? [{ $set: { ...set, refundedCop: '$totalCop' } }] : { $set: set };
      const doc = await orders.findOneAndUpdate(filter, update, { returnDocument: 'after' });
      return doc ? toRecord(doc) : null;
    },

    setShipment: async (tenantId, id, shipment, statuses) => {
      const doc = await orders.findOneAndUpdate(
        { _id: id, tenantId, orderStatus: { $in: [...statuses] }, $or: [{ shipment: null }, { shipment: { $exists: false } }] },
        { $set: { shipment } },
        { returnDocument: 'after' },
      );
      return doc ? toRecord(doc) : null;
    },

    setInvoice: async (tenantId, id, invoice) => {
      const doc = await orders.findOneAndUpdate(
        { _id: id, tenantId, paymentStatus: 'paid', $or: [{ invoice: null }, { invoice: { $exists: false } }, { 'invoice.status': 'rejected' }] },
        { $set: { invoice }, $push: { invoiceAttempts: invoice } },
        { returnDocument: 'after' },
      );
      return doc ? toRecord(doc) : null;
    },

    // Suma el reembolso y decide el estado en una sola operación atómica, y no deja devolver más de lo cobrado.
    applyRefund: async (tenantId, id, amountCop) => {
      const doc = await orders.findOneAndUpdate(
        {
          _id: id,
          tenantId,
          paymentStatus: { $in: ['paid', 'partially_refunded'] },
          $expr: { $lte: [{ $add: [{ $ifNull: ['$refundedCop', 0] }, amountCop] }, '$totalCop'] },
        },
        [
          { $set: { refundedCop: { $add: [{ $ifNull: ['$refundedCop', 0] }, amountCop] } } },
          { $set: { paymentStatus: { $cond: [{ $gte: ['$refundedCop', '$totalCop'] }, 'refunded', 'partially_refunded'] } } },
        ],
        { returnDocument: 'after' },
      );
      return doc ? toRecord(doc) : null;
    },

    countPendingByPhone: (tenantId, phone) =>
      orders.countDocuments(
        { tenantId, orderStatus: 'pending_confirmation', contactPhone: phone },
        { limit: ORDER_LIMITS.maxPendingPerPhone },
      ),

    listExpiredUnpaid: async (before, limit) => {
      const due: Filter<OrderDoc>[] = [];
      for (const kind of PAYMENT_METHOD_KINDS) {
        const cutoff = before[kind];
        if (cutoff) due.push({ paymentMethodKind: kind, createdAt: { $lt: cutoff } });
      }
      if (due.length === 0) return [];
      const docs = await orders
        .find(
          // Los pedidos históricos importados no vencen: no se cobran por SalePilot ni retienen inventario.
          { orderStatus: 'pending_confirmation', paymentStatus: { $in: [...UNPAID_PAYMENT_STATUSES] }, imported: { $ne: true }, $or: due },
          { projection: { _id: 1, tenantId: 1 } },
        )
        .sort({ createdAt: 1 })
        .limit(limit)
        .toArray();
      return docs.map((doc) => ({ tenantId: doc.tenantId, id: doc._id }));
    },

    cancelUnpaid: async (tenantId, id, reason) => {
      const doc = await orders.findOneAndUpdate(
        { _id: id, tenantId, orderStatus: 'pending_confirmation', paymentStatus: { $in: [...UNPAID_PAYMENT_STATUSES] } },
        { $set: { orderStatus: 'cancelled', cancelReason: reason } },
        { returnDocument: 'after' },
      );
      return doc ? toRecord(doc) : null;
    },

    markStockReleased: async (tenantId, id) => {
      const result = await orders.updateOne({ _id: id, tenantId, stockReleased: false }, { $set: { stockReleased: true } });
      return result.modifiedCount === 1;
    },

    // Agregación sobre los pedidos del contacto: se recalcula completo, nunca se incrementa (decisiones 5C).
    totalsFor: async (tenantId, contactId) => {
      const docs = await orders.find({ tenantId, contactId }, { projection: { orderStatus: 1, paymentStatus: 1, totalCop: 1, refundedCop: 1 } }).toArray();
      const counted = docs.filter((doc) => countsForTotals(doc));
      return { count: counted.length, spentCop: counted.reduce((sum, doc) => sum + spentOf(doc), 0) };
    },

    anonymizeContact: async (tenantId, contactId) => {
      await orders.updateMany(
        { tenantId, contactId },
        {
          $set: {
            contactName: 'Contacto suprimido',
            contactPhone: '',
            searchText: '',
            'shippingAddress.addressLine': '',
            'shippingAddress.notes': null,
          },
        },
      );
    },
  };
};
