import type { Collection, Db } from 'mongodb';
import type { StockLedger, StockLine } from '../application/stock.js';

/**
 * Inventario para las compras de la tienda. Descuenta de forma atómica por variante: la guarda `quantity >= n` va en el
 * mismo filtro que el `$inc`, así dos compras a la vez nunca dejan existencias negativas. Sin transacciones: si una línea
 * no alcanza, se devuelve lo ya descontado. Solo toca productos `active` del negocio.
 */
interface ProductStockDoc {
  _id: string;
  tenantId: string;
  status: string;
  variants: Array<{ id: string; quantity: number }>;
}

export const createMongoStockLedger = (db: Db): StockLedger => {
  const products: Collection<ProductStockDoc> = db.collection('catalog_products');

  const take = async (tenantId: string, line: StockLine): Promise<boolean> => {
    const result = await products.updateOne(
      { _id: line.productId, tenantId, status: 'active', variants: { $elemMatch: { id: line.variantId, quantity: { $gte: line.quantity } } } },
      { $inc: { 'variants.$.quantity': -line.quantity } },
    );
    return result.modifiedCount === 1;
  };

  const give = async (tenantId: string, line: StockLine): Promise<void> => {
    await products.updateOne(
      { _id: line.productId, tenantId, 'variants.id': line.variantId },
      { $inc: { 'variants.$.quantity': line.quantity } },
    );
  };

  return {
    reserve: async (tenantId, lines) => {
      const taken: StockLine[] = [];
      for (const line of lines) {
        let took: boolean;
        try {
          took = await take(tenantId, line);
        } catch (error) {
          // Un fallo a mitad de camino no deja unidades descontadas sin pedido.
          for (const done of taken) await give(tenantId, done);
          throw error;
        }
        if (took) {
          taken.push(line);
          continue;
        }
        for (const done of taken) await give(tenantId, done);
        const doc = await products.findOne({ _id: line.productId, tenantId }, { projection: { variants: 1 } });
        const available = doc?.variants.find((variant) => variant.id === line.variantId)?.quantity ?? 0;
        return { ok: false, productId: line.productId, available: Math.max(0, available) };
      }
      return { ok: true };
    },

    release: async (tenantId, lines) => {
      for (const line of lines) await give(tenantId, line);
    },
  };
};
