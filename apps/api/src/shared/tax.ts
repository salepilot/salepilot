/**
 * IVA incluido en un precio, con la tarifa que la persona definió en el producto (la norma tributaria decide si lleva IVA y
 * a qué tarifa). El precio del catálogo ya es el total: el impuesto se saca de él, no se suma. Pesos enteros.
 */
export const includedTaxCop = (priceCop: number, ratePercentage: number): number =>
  ratePercentage === 0 ? 0 : Math.round(priceCop - priceCop / (1 + ratePercentage / 100));
