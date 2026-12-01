import { MongoServerError, type Collection, type Db, type UpdateFilter } from 'mongodb';
import type { CheckoutStore } from '../application/ports.js';
import type { CheckoutAddress, CheckoutChanges, CheckoutContact, CheckoutRecord, PaymentKind, ShippingQuote } from '../domain/types.js';

/**
 * Un documento por borrador. Guarda nombre, correo, teléfono y dirección SIN cifrado por campo (decisión B12b): dura 2 horas
 * desde el último cambio y Mongo lo borra solo. Nunca datos de tarjeta.
 */
interface CheckoutDoc {
  _id: string;
  tenantId: string;
  cartId: string;
  status: 'open' | 'completed' | 'expired';
  contact: CheckoutContact;
  shippingAddress: CheckoutAddress;
  deliveryOptionId: string | null;
  paymentMethodKind: PaymentKind | null;
  acceptTerms: boolean;
  acceptDataProcessing: boolean;
  policiesVersion: number | null;
  /** Los borradores anteriores a este registro no lo llevan. */
  shippingQuote?: ShippingQuote | null;
  /** Pedido que nació de este borrador (al completarlo). */
  orderId?: string;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}

const COLLECTION = 'checkouts';
const DUPLICATE_KEY = 11000;

export const ensureCheckoutIndexes = async (db: Db): Promise<void> => {
  const checkouts = db.collection(COLLECTION);
  // Un solo borrador abierto por carrito (empieza por tenantId, como todo índice de negocio).
  await checkouts.createIndex({ tenantId: 1, cartId: 1 }, { unique: true, partialFilterExpression: { status: 'open' } });
  // Excepción documentada: el TTL solo puede ser de un campo. El código descarta los vencidos por reloj sin esperar a Mongo.
  await checkouts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
};

const toRecord = (doc: CheckoutDoc): CheckoutRecord => ({
  id: doc._id,
  tenantId: doc.tenantId,
  cartId: doc.cartId,
  status: doc.status,
  contact: doc.contact,
  shippingAddress: doc.shippingAddress,
  deliveryOptionId: doc.deliveryOptionId,
  shippingQuote: doc.shippingQuote ?? null,
  paymentMethodKind: doc.paymentMethodKind,
  acceptTerms: doc.acceptTerms,
  acceptDataProcessing: doc.acceptDataProcessing,
  policiesVersion: doc.policiesVersion,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
  expiresAt: doc.expiresAt,
});

/**
 * Convierte los cambios en un `$set` con claves fijas del código (nunca claves que vengan del cliente): así un cuerpo
 * con `$` o puntos no puede tocar otros campos. Los datos de contacto y dirección se cambian campo a campo.
 */
const setOf = (changes: CheckoutChanges, now: Date, expiresAt: Date): Record<string, unknown> => {
  const set: Record<string, unknown> = { updatedAt: now, expiresAt };
  const { contact, shippingAddress } = changes;
  if (contact?.fullName !== undefined) set['contact.fullName'] = contact.fullName;
  if (contact?.email !== undefined) set['contact.email'] = contact.email;
  if (contact?.phone !== undefined) set['contact.phone'] = contact.phone;
  if (shippingAddress?.addressLine !== undefined) set['shippingAddress.addressLine'] = shippingAddress.addressLine;
  if (shippingAddress?.city !== undefined) set['shippingAddress.city'] = shippingAddress.city;
  if (shippingAddress?.department !== undefined) set['shippingAddress.department'] = shippingAddress.department;
  if (shippingAddress?.notes !== undefined) set['shippingAddress.notes'] = shippingAddress.notes;
  if (changes.deliveryOptionId !== undefined) set['deliveryOptionId'] = changes.deliveryOptionId;
  if (changes.shippingQuote !== undefined) set['shippingQuote'] = changes.shippingQuote;
  if (changes.paymentMethodKind !== undefined) set['paymentMethodKind'] = changes.paymentMethodKind;
  if (changes.acceptTerms !== undefined) set['acceptTerms'] = changes.acceptTerms;
  if (changes.acceptDataProcessing !== undefined) set['acceptDataProcessing'] = changes.acceptDataProcessing;
  if (changes.policiesVersion !== undefined) set['policiesVersion'] = changes.policiesVersion;
  return set;
};

export const createMongoCheckoutStore = (db: Db): CheckoutStore => {
  const checkouts: Collection<CheckoutDoc> = db.collection(COLLECTION);

  return {
    insert: async (checkout) => {
      try {
        await checkouts.insertOne({
          _id: checkout.id,
          tenantId: checkout.tenantId,
          cartId: checkout.cartId,
          status: checkout.status,
          contact: checkout.contact,
          shippingAddress: checkout.shippingAddress,
          deliveryOptionId: checkout.deliveryOptionId,
          shippingQuote: checkout.shippingQuote,
          paymentMethodKind: checkout.paymentMethodKind,
          acceptTerms: checkout.acceptTerms,
          acceptDataProcessing: checkout.acceptDataProcessing,
          policiesVersion: checkout.policiesVersion,
          createdAt: checkout.createdAt,
          updatedAt: checkout.updatedAt,
          expiresAt: checkout.expiresAt,
        });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'exists';
        throw error;
      }
    },

    find: async (tenantId, id, now) => {
      const doc = await checkouts.findOne({ _id: id, tenantId, expiresAt: { $gt: now } });
      return doc ? toRecord(doc) : null;
    },

    findOpenByCart: async (tenantId, cartId, now) => {
      const doc = await checkouts.findOne({ tenantId, cartId, status: 'open', expiresAt: { $gt: now } });
      return doc ? toRecord(doc) : null;
    },

    removeExpiredForCart: async (tenantId, cartId, now) => {
      await checkouts.deleteMany({ tenantId, cartId, status: 'open', expiresAt: { $lte: now } });
    },

    complete: async (tenantId, id, orderId, now, expiresAt) => {
      await checkouts.updateOne(
        { _id: id, tenantId, status: 'open' },
        { $set: { status: 'completed', orderId, updatedAt: now, expiresAt } },
      );
    },

    update: async (tenantId, id, changes, now, expiresAt) => {
      const update: UpdateFilter<CheckoutDoc> = { $set: setOf(changes, now, expiresAt) };
      const doc = await checkouts.findOneAndUpdate(
        { _id: id, tenantId, status: 'open', expiresAt: { $gt: now } },
        update,
        { returnDocument: 'after' },
      );
      return doc ? toRecord(doc) : null;
    },
  };
};
