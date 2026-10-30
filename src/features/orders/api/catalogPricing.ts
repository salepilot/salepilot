/** Lo mínimo de un producto del catálogo que necesitan los resúmenes de precio y stock. */
interface PricedProduct {
  variants: readonly { priceCop: number; quantity: number }[];
}

export interface CatalogPriceSummary {
  amount: number;
  /** Hay más de una variante con precios distintos: se muestra «Desde». */
  isFrom: boolean;
}

/** Precio más bajo del producto; marca «desde» si las variantes no cuestan lo mismo. */
export const summarizeCatalogPrice = (product: PricedProduct): CatalogPriceSummary => {
  const prices = product.variants.map((variant) => variant.priceCop);
  if (prices.length === 0) return { amount: 0, isFrom: false };
  const lowest = Math.min(...prices);
  return { amount: lowest, isFrom: prices.some((price) => price !== lowest) };
};

export const catalogProductQuantity = (product: PricedProduct): number =>
  product.variants.reduce((total, variant) => total + variant.quantity, 0);
