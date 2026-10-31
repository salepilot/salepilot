/** Fuente de las cifras de mercado de la sección de métricas (artículo de Branch, 10 de julio de 2026). */
export const METRICS_SOURCE_URL = 'https://branch.com.co/marketing-digital/estadisticas-de-ecommerce-colombia-2026/';

/**
 * Cifras del comercio electrónico colombiano en 2025 (Branch, con datos de la CCCE). Son la única
 * fuente numérica de la landing: las tarjetas de «Impacto» las muestran y la calculadora deriva de
 * ellas el ticket de referencia. Los textos visibles se editan en el catálogo i18n.
 */
export const MARKET_2025 = {
  salesCop: 145_400_000_000_000,
  transactions: 684_600_000,
} as const;
