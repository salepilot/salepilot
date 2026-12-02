import { MongoServerError, type Collection, type Db, type Filter } from 'mongodb';
import { newId } from '../../../shared/ids.js';
import { rateLimited } from '../../../shared/errors.js';
import type { BookingFilter, BookingStore, IdempotencyRecord, Page } from '../application/ports.js';
import { BOOKING_LIMITS, OPEN_STATUSES } from '../domain/rules.js';
import type { AgendaSettings, BookingRecord, ProfessionalRecord, ServiceRecord, WaitlistRecord } from '../domain/types.js';

type BookingDoc = BookingRecord & { _id: string; searchText: string };
type WaitlistDoc = WaitlistRecord & { _id: string };
type ProfessionalDoc = ProfessionalRecord & { _id: string };
type ServiceDoc = ServiceRecord & { _id: string };
type SettingsDoc = AgendaSettings & { _id: string; tenantId: string; updatedAt: Date };
type IdempotencyDoc = IdempotencyRecord & { _id: string };
interface LockDoc {
  _id: string;
  owner: string;
  until: Date;
}

const DUPLICATE_KEY = 11000;
/** El candado vence solo: un proceso que se corta no deja la agenda bloqueada. */
const LOCK_LEASE_MS = 15_000;
const LOCK_WAIT_MS = 8_000;
const LOCK_RETRY_MS = 40;
/** Tope de documentos por consulta sin paginar (reservas abiertas de una ventana, lista de espera activa). */
const SCAN_LIMIT = 5_000;

export const ensureBookingIndexes = async (db: Db): Promise<void> => {
  const bookings = db.collection('bookings');
  await bookings.createIndex({ tenantId: 1, bookingNumber: 1 }, { unique: true });
  await bookings.createIndex({ tenantId: 1, startsAt: 1, _id: 1 });
  await bookings.createIndex({ tenantId: 1, status: 1, blockedUntil: 1 });
  await bookings.createIndex({ tenantId: 1, createdAt: -1, _id: -1 });
  await bookings.createIndex({ tenantId: 1, contactId: 1, startsAt: 1 });
  await bookings.createIndex({ tenantId: 1, seriesId: 1 });
  await bookings.createIndex({ tenantId: 1, contactPhone: 1, status: 1 });
  const waitlist = db.collection('booking_waitlist');
  await waitlist.createIndex({ tenantId: 1, status: 1, createdAt: 1 });
  await waitlist.createIndex({ tenantId: 1, startsAt: 1, _id: 1 });
  await waitlist.createIndex({ tenantId: 1, contactId: 1 });
  // Excepción documentada: el trabajo de ofertas vencidas recorre todos los negocios; el filtro parcial lo mantiene diminuto.
  await waitlist.createIndex({ offerExpiresAt: 1 }, { partialFilterExpression: { status: 'offered' } });
  await db.collection('booking_services').createIndex({ tenantId: 1, productId: 1 }, { unique: true });
  await db.collection('booking_professionals').createIndex({ tenantId: 1, createdAt: 1 });
  // Excepción documentada: el índice TTL no empieza por `tenantId`.
  await db.collection('booking_idempotency').createIndex({ createdAt: 1 }, { expireAfterSeconds: BOOKING_LIMITS.idempotencyHours * 3600 });
};

const strip = <T extends { _id: string }>({ _id: _unused, ...record }: T): Omit<T, '_id'> => {
  void _unused;
  return record;
};

const toBooking = ({ searchText: _unused, ...doc }: BookingDoc): BookingRecord => {
  void _unused;
  return strip(doc);
};

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const searchTextOf = (record: BookingRecord): string => normalize(`${record.bookingNumber} ${record.contactName} ${record.contactPhone}`);
const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const encodeCursor = (at: Date, id: string): string => Buffer.from(JSON.stringify({ at: at.getTime(), id })).toString('base64url');
const decodeCursor = (raw: string | undefined): { at: Date; id: string } | null => {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null) return null;
    const at: unknown = Reflect.get(parsed, 'at');
    const id: unknown = Reflect.get(parsed, 'id');
    return typeof at === 'number' && typeof id === 'string' ? { at: new Date(at), id } : null;
  } catch {
    return null;
  }
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export const createMongoBookingStore = (db: Db): BookingStore => {
  const bookings: Collection<BookingDoc> = db.collection('bookings');
  const waitlist: Collection<WaitlistDoc> = db.collection('booking_waitlist');
  const services: Collection<ServiceDoc> = db.collection('booking_services');
  const professionals: Collection<ProfessionalDoc> = db.collection('booking_professionals');
  const settings: Collection<SettingsDoc> = db.collection('booking_settings');
  const activation: Collection<{ _id: string; tenantId: string; sellsServices: boolean; updatedAt: Date }> = db.collection('booking_activation');
  const idempotency: Collection<IdempotencyDoc> = db.collection('booking_idempotency');
  const locks: Collection<LockDoc> = db.collection('booking_locks');
  const counters: Collection<{ _id: string; seq: number }> = db.collection('counters');

  /** Usa el reloj real (no el de pruebas): el candado mide tiempo de ejecución, no fechas de negocio. */
  const acquire = async (tenantId: string, owner: string): Promise<boolean> => {
    try {
      const now = Date.now();
      await locks.updateOne(
        { _id: tenantId, until: { $lte: new Date(now) } },
        { $set: { owner, until: new Date(now + LOCK_LEASE_MS) } },
        { upsert: true },
      );
      return true;
    } catch (error) {
      if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return false;
      throw error;
    }
  };

  const idempotencyId = (tenantId: string, scope: string, keyHash: string): string => `${tenantId}:${scope}:${keyHash}`;

  return {
    withAgendaLock: async (tenantId, task) => {
      const owner = newId('lock');
      const deadline = Date.now() + LOCK_WAIT_MS;
      while (!(await acquire(tenantId, owner))) {
        if (Date.now() >= deadline) throw rateLimited(2);
        await sleep(LOCK_RETRY_MS);
      }
      try {
        return await task();
      } finally {
        await locks.updateOne({ _id: tenantId, owner }, { $set: { until: new Date(0) } });
      }
    },

    getActivation: async (tenantId) => (await activation.findOne({ _id: tenantId }))?.sellsServices ?? null,
    saveActivation: async (tenantId, sellsServices, now) => {
      await activation.replaceOne({ _id: tenantId }, { tenantId, sellsServices, updatedAt: now }, { upsert: true });
    },

    getSettings: async (tenantId) => {
      const doc = await settings.findOne({ _id: tenantId });
      if (!doc) return null;
      const { tenantId: _tenant, updatedAt: _updated, ...record } = strip(doc);
      void _tenant;
      void _updated;
      return record;
    },
    saveSettings: async (tenantId, record, now) => {
      await settings.replaceOne({ _id: tenantId }, { ...record, tenantId, updatedAt: now }, { upsert: true });
    },

    findService: async (tenantId, productId) => {
      const doc = await services.findOne({ tenantId, productId });
      return doc ? strip(doc) : null;
    },
    listServices: async (tenantId) => (await services.find({ tenantId }).limit(SCAN_LIMIT).toArray()).map(strip),
    saveService: async (record) => {
      await services.replaceOne({ _id: `${record.tenantId}:${record.productId}`, tenantId: record.tenantId }, record, { upsert: true });
    },

    listProfessionals: async (tenantId) => (await professionals.find({ tenantId }).sort({ createdAt: 1 }).limit(SCAN_LIMIT).toArray()).map(strip),
    saveProfessional: async (record) => {
      await professionals.replaceOne({ _id: record.id, tenantId: record.tenantId }, record, { upsert: true });
    },

    nextSequence: async (tenantId, count) => {
      const doc = await counters.findOneAndUpdate(
        { _id: `booking:${tenantId}` },
        { $inc: { seq: count } },
        { upsert: true, returnDocument: 'after' },
      );
      return (doc?.seq ?? count) - count + 1;
    },

    insertBookings: async (records) => {
      await bookings.insertMany(records.map((record) => ({ ...record, _id: record.id, searchText: searchTextOf(record) })));
    },
    saveBooking: async (record) => {
      await bookings.replaceOne({ _id: record.id, tenantId: record.tenantId }, { ...record, searchText: searchTextOf(record) });
    },
    findBooking: async (tenantId, id) => {
      const doc = await bookings.findOne({ _id: id, tenantId });
      return doc ? toBooking(doc) : null;
    },
    findBookings: async (tenantId, ids) => (await bookings.find({ tenantId, _id: { $in: [...ids] } }).toArray()).map(toBooking),
    seriesBookings: async (tenantId, seriesId) => (await bookings.find({ tenantId, seriesId }).sort({ seriesIndex: 1 }).toArray()).map(toBooking),

    listBookings: async (tenantId, filter: BookingFilter, query): Promise<Page<BookingRecord>> => {
      const field = filter.sort === 'createdAt_desc' ? 'createdAt' : 'startsAt';
      const ascending = filter.sort === 'startsAt_asc';
      const match: Filter<BookingDoc> = { tenantId };
      if (filter.statuses) match.status = { $in: [...filter.statuses] };
      if (filter.from || filter.to) match.startsAt = { ...(filter.from ? { $gte: filter.from } : {}), ...(filter.to ? { $lt: filter.to } : {}) };
      if (filter.productId) match.productId = filter.productId;
      if (filter.professionalId) match.professionalId = filter.professionalId;
      if (filter.contactId) match.contactId = filter.contactId;
      if (filter.text) match.searchText = { $regex: escapeRegex(filter.text) };
      const cursor = decodeCursor(query.cursor);
      if (cursor) {
        const beyond = ascending ? '$gt' : '$lt';
        match.$or = [{ [field]: { [beyond]: cursor.at } }, { [field]: cursor.at, _id: { [beyond]: cursor.id } }];
      }
      const order = ascending ? 1 : -1;
      const docs = await bookings
        .find(match)
        .sort({ [field]: order, _id: order })
        .limit(query.limit + 1)
        .toArray();
      const items = docs.slice(0, query.limit).map(toBooking);
      const last = items.at(-1);
      return { items, next: docs.length > query.limit && last ? encodeCursor(last[field], last.id) : null };
    },

    openBookings: async (tenantId, from, to) =>
      (
        await bookings
          .find({ tenantId, status: { $in: [...OPEN_STATUSES] }, blockedUntil: { $gt: from }, ...(to ? { startsAt: { $lt: to } } : {}) })
          .limit(SCAN_LIMIT)
          .toArray()
      ).map(toBooking),
    countCreatedSince: (tenantId, since) => bookings.countDocuments({ tenantId, createdAt: { $gte: since } }),
    countOpenByPhone: (tenantId, phone, now) =>
      bookings.countDocuments({ tenantId, contactPhone: phone, status: { $in: [...OPEN_STATUSES] }, startsAt: { $gt: now } }),

    insertWaitlist: async (record) => {
      await waitlist.insertOne({ ...record, _id: record.id });
    },
    saveWaitlist: async (record) => {
      await waitlist.replaceOne({ _id: record.id, tenantId: record.tenantId }, record);
    },
    findWaitlist: async (tenantId, id) => {
      const doc = await waitlist.findOne({ _id: id, tenantId });
      return doc ? strip(doc) : null;
    },
    listWaitlist: async (tenantId, filter, query) => {
      const match: Filter<WaitlistDoc> = { tenantId };
      if (filter.statuses) match.status = { $in: [...filter.statuses] };
      if (filter.productId) match.productId = filter.productId;
      if (filter.from || filter.to) match.startsAt = { ...(filter.from ? { $gte: filter.from } : {}), ...(filter.to ? { $lt: filter.to } : {}) };
      const cursor = decodeCursor(query.cursor);
      if (cursor) match.$or = [{ startsAt: { $gt: cursor.at } }, { startsAt: cursor.at, _id: { $gt: cursor.id } }];
      const docs = await waitlist
        .find(match)
        .sort({ startsAt: 1, _id: 1 })
        .limit(query.limit + 1)
        .toArray();
      const items = docs.slice(0, query.limit).map(strip);
      const last = items.at(-1);
      return { items, next: docs.length > query.limit && last ? encodeCursor(last.startsAt, last.id) : null };
    },
    activeWaitlist: async (tenantId, productId) =>
      (
        await waitlist
          .find({ tenantId, status: { $in: ['waiting', 'offered'] }, ...(productId ? { productId } : {}) })
          .sort({ createdAt: 1, _id: 1 })
          .limit(SCAN_LIMIT)
          .toArray()
      ).map(strip),
    countActiveWaitlistByPhone: (tenantId, phone) =>
      waitlist.countDocuments({ tenantId, contactPhone: phone, status: { $in: ['waiting', 'offered'] } }),
    tenantsWithExpiredOffers: async (now, limit) => {
      const docs = await waitlist
        .find({ status: 'offered', offerExpiresAt: { $lte: now } }, { projection: { tenantId: 1 } })
        .limit(limit)
        .toArray();
      return [...new Set(docs.map((doc) => doc.tenantId))];
    },

    findIdempotent: async (tenantId, scope, keyHash) => {
      const doc = await idempotency.findOne({ _id: idempotencyId(tenantId, scope, keyHash) });
      return doc ? strip(doc) : null;
    },
    saveIdempotent: async (record) => {
      await idempotency.replaceOne({ _id: idempotencyId(record.tenantId, record.scope, record.keyHash) }, record, { upsert: true });
    },

    anonymizeContact: async (tenantId, contactId) => {
      const erased = { contactName: 'Datos suprimidos', contactPhone: '', contactEmail: null };
      await bookings.updateMany({ tenantId, contactId }, { $set: { ...erased, notes: null, searchText: '' } });
      await waitlist.updateMany({ tenantId, contactId, status: { $in: ['waiting', 'offered'] } }, { $set: { status: 'cancelled', offerExpiresAt: null } });
      await waitlist.updateMany({ tenantId, contactId }, { $set: erased });
    },
  };
};
