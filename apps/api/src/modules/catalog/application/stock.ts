/**
 * Inventario para las compras de la tienda. El catálogo es el dueño de los datos: el módulo de pedidos declara su propio
 * puerto con esta misma forma y `compose.ts` los conecta, así ningún módulo importa los internos del otro.
 */
export interface StockLine {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface StockLedger {
  reserve(tenantId: string, lines: readonly StockLine[]): Promise<{ ok: true } | { ok: false; productId: string; available: number }>;
  release(tenantId: string, lines: readonly StockLine[]): Promise<void>;
}
