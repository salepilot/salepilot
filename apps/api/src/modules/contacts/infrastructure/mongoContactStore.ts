import { MongoServerError, type Db, type Filter } from 'mongodb';
import { tenantCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { ContactStore } from '../application/ports.js';
import { normalizeText, searchTextOf } from '../domain/rules.js';
import type { ContactChannel, ContactRecord } from '../domain/types.js';

interface ContactDoc {
  _id: string;
  tenantId: string;
  fullName: string;
  phone: string;
  /** Igual a `phone` mientras el contacto existe; se quita al suprimirlo para liberar el teléfono. */
  phoneKey?: string;
  email: string | null;
  channel: ContactChannel;
  tags: string[];
  notes: string | null;
  totalOrdersCount: number;
  totalSpentCop: number;
  searchText: string;
  createdAt: Date;
  erasedAt: Date | null;
}

const COLLECTION = 'contacts';
const DUPLICATE_KEY = 11000;

export const ensureContactIndexes = async (db: Db): Promise<void> => {
  const contacts = tenantCollection(db, COLLECTION);
  await contacts.ensureIndex({ tenantId: 1, phoneKey: 1 }, { unique: true, partialFilterExpression: { phoneKey: { $type: 'string' } } });
  await contacts.ensureIndex({ tenantId: 1, createdAt: -1, _id: -1 });
};

const toRecord = (doc: ContactDoc): ContactRecord => ({
  id: doc._id,
  tenantId: doc.tenantId,
  fullName: doc.fullName,
  phone: doc.phone,
  email: doc.email,
  channel: doc.channel,
  tags: doc.tags,
  notes: doc.notes,
  totalOrdersCount: doc.totalOrdersCount,
  totalSpentCop: doc.totalSpentCop,
  createdAt: doc.createdAt,
  erasedAt: doc.erasedAt,
});

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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

export const createMongoContactStore = (db: Db): ContactStore => {
  const contacts = tenantCollection<ContactDoc>(db, COLLECTION);

  return {
    insert: async (contact) => {
      try {
        await contacts.forTenant(contact.tenantId).insertOne({
          _id: contact.id,
          tenantId: contact.tenantId,
          fullName: contact.fullName,
          phone: contact.phone,
          phoneKey: contact.phone,
          email: contact.email,
          channel: contact.channel,
          tags: contact.tags,
          notes: contact.notes,
          totalOrdersCount: contact.totalOrdersCount,
          totalSpentCop: contact.totalSpentCop,
          searchText: searchTextOf(contact.fullName, contact.phone),
          createdAt: contact.createdAt,
          erasedAt: contact.erasedAt,
        });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'exists';
        throw error;
      }
    },

    findById: async (tenantId, id) => {
      const doc = await contacts.forTenant(tenantId).findOne({ _id: id, tenantId });
      return doc ? toRecord(doc) : null;
    },

    findByPhone: async (tenantId, phone) => {
      const doc = await contacts.forTenant(tenantId).findOne({ tenantId, phoneKey: phone });
      return doc ? toRecord(doc) : null;
    },

    list: async (tenantId, query) => {
      const filter: Filter<ContactDoc> = { tenantId };
      if (query.text) filter.searchText = { $regex: escapeRegex(normalizeText(query.text)) };
      const cursor = decodeCursor(query.cursor);
      if (cursor) filter.$or = [{ createdAt: { $lt: cursor.at } }, { createdAt: cursor.at, _id: { $lt: cursor.id } }];
      const docs = await contacts.forTenant(tenantId).find(filter).sort({ createdAt: -1, _id: -1 }).limit(query.limit + 1).toArray();
      const page = docs.slice(0, query.limit);
      const last = page.at(-1);
      return { items: page.map(toRecord), next: docs.length > query.limit && last ? encodeCursor(last.createdAt, last._id) : null };
    },

    update: async (tenantId, id, changes) => {
      const set: Partial<ContactDoc> = {};
      if (changes.tags !== undefined) set.tags = changes.tags;
      if (changes.notes !== undefined) set.notes = changes.notes;
      const doc =
        Object.keys(set).length > 0
          ? await contacts.forTenant(tenantId).findOneAndUpdate({ _id: id, tenantId }, { $set: set }, { returnDocument: 'after' })
          : await contacts.forTenant(tenantId).findOne({ _id: id, tenantId });
      return doc ? toRecord(doc) : null;
    },

    fillEmail: async (tenantId, id, email) => {
      await contacts.forTenant(tenantId).updateOne({ _id: id, tenantId, email: null }, { $set: { email } });
    },

    setTotals: async (tenantId, id, totals) => {
      await contacts.forTenant(tenantId).updateOne({ _id: id, tenantId }, { $set: { totalOrdersCount: totals.count, totalSpentCop: totals.spentCop } });
    },

    erase: async (tenantId, id, now) => {
      const doc = await contacts.forTenant(tenantId).findOneAndUpdate(
        { _id: id, tenantId },
        {
          $set: { fullName: 'Contacto suprimido', phone: '', email: null, notes: null, tags: [], searchText: '', erasedAt: now },
          $unset: { phoneKey: '' },
        },
        { returnDocument: 'after' },
      );
      return doc ? toRecord(doc) : null;
    },
  };
};
