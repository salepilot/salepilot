import type { Db } from 'mongodb';
import { tenantCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { CartStore } from '../application/ports.js';
import type { CartLine, CartRecord } from '../domain/types.js';

/** Un documento por carrito. El `_id` es el id opaco (128 bits aleatorios); `rev` sube con cada escritura de líneas. */
interface CartDoc {
  _id: string;
  tenantId: string;
  rev: number;
  lines: CartLine[];
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}

const COLLECTION = 'carts';

/**
 * Excepción documentada a «todo índice empieza por tenantId»: el índice de vencimiento (TTL) solo puede ser de un campo.
 * Las consultas van por `_id` (único y no adivinable) acotado por `tenantId` en el filtro. Mongo borra el carrito
 * vencido solo; el código además descarta los vencidos por reloj, porque ese borrado tarda hasta un minuto.
 */
export const ensureCartIndexes = async (db: Db): Promise<void> => {
  await tenantCollection(db, COLLECTION).ensureIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
};

const toRecord = (doc: CartDoc): CartRecord => ({
  id: doc._id,
  tenantId: doc.tenantId,
  rev: doc.rev,
  lines: doc.lines,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
  expiresAt: doc.expiresAt,
});

export const createMongoCartStore = (db: Db): CartStore => {
  const carts = tenantCollection<CartDoc>(db, COLLECTION);

  return {
    insert: async (cart) => {
      await carts.forTenant(cart.tenantId).insertOne({
        _id: cart.id,
        tenantId: cart.tenantId,
        rev: cart.rev,
        lines: cart.lines,
        createdAt: cart.createdAt,
        updatedAt: cart.updatedAt,
        expiresAt: cart.expiresAt,
      });
    },

    find: async (tenantId, id, now) => {
      const doc = await carts.forTenant(tenantId).findOne({ _id: id, tenantId, expiresAt: { $gt: now } });
      return doc ? toRecord(doc) : null;
    },

    touch: async (tenantId, id, now, expiresAt) => {
      const doc = await carts.forTenant(tenantId).findOneAndUpdate(
        { _id: id, tenantId, expiresAt: { $gt: now } },
        { $set: { updatedAt: now, expiresAt } },
        { returnDocument: 'after' },
      );
      return doc ? toRecord(doc) : null;
    },

    saveLines: async (tenantId, id, expectedRev, lines, now, expiresAt) => {
      const doc = await carts.forTenant(tenantId).findOneAndUpdate(
        { _id: id, tenantId, rev: expectedRev, expiresAt: { $gt: now } },
        { $set: { lines, updatedAt: now, expiresAt }, $inc: { rev: 1 } },
        { returnDocument: 'after' },
      );
      if (doc) return toRecord(doc);
      // No se aplicó: o cambió la revisión (otra petición escribió) o el carrito ya no existe.
      const stillThere = await carts.forTenant(tenantId).findOne({ _id: id, tenantId, expiresAt: { $gt: now } }, { projection: { _id: 1 } });
      return stillThere ? 'conflict' : 'gone';
    },
  };
};
