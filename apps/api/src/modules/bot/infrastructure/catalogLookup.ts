import { htmlToPlain } from '../domain/guard.js';
import type { CatalogCandidate } from '../domain/types.js';
import type { CatalogLookup } from '../application/ports.js';

/**
 * Lo que el bot necesita de la lectura pública del catálogo (la misma que usa la tienda: solo productos activos y visibles de ese negocio).
 * La declara el bot y `compose.ts` conecta el lector del catálogo: ningún módulo importa los internos del otro.
 */
export interface CatalogReader {
  listProducts(
    tenantId: string,
    query: { text?: string; sort: 'popular'; limit: number },
  ): Promise<{
    items: Array<{
      id: string;
      title: string;
      descriptionHtml: string;
      trackInventory: boolean;
      tax: { applies: boolean };
      variants: Array<{ title: string; priceCop: number; quantity: number }>;
    }>;
  }>;
}

/** PROPUESTA (ajustable): productos que se le muestran al modelo en cada respuesta. */
const CANDIDATES_MAX = 6;
const PER_TERM = 3;
const DESCRIPTION_MAX = 240;

export const createCatalogLookup = (reader: CatalogReader): CatalogLookup => ({
  candidates: async (tenantId, text, terms) => {
    const found = new Map<string, CatalogCandidate>();
    const collect = async (query: string | undefined, limit: number): Promise<void> => {
      const page = await reader.listProducts(tenantId, { ...(query === undefined ? {} : { text: query }), sort: 'popular', limit });
      for (const product of page.items) {
        if (found.size >= CANDIDATES_MAX || found.has(product.id)) continue;
        found.set(product.id, {
          id: product.id,
          title: product.title,
          description: htmlToPlain(product.descriptionHtml, DESCRIPTION_MAX),
          taxApplies: product.tax.applies,
          variants: product.variants.slice(0, 6).map((variant) => ({ title: variant.title, priceCop: variant.priceCop, available: !product.trackInventory || variant.quantity > 0 })),
        });
      }
    };
    if (text.trim() !== '') await collect(text.trim().slice(0, 200), PER_TERM + 2);
    for (const term of terms) await collect(term, PER_TERM);
    // Sin coincidencias (un saludo, una pregunta general): los más populares, para que el bot solo recomiende lo que existe.
    if (found.size === 0) await collect(undefined, CANDIDATES_MAX);
    return [...found.values()];
  },
});
