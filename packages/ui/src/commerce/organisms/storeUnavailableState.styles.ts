/** Clases del título del estado no disponible (identificadores de diseño, no texto visible). */
export const STORE_UNAVAILABLE_HEADING_CLASS = 'text-2xl font-bold focus:outline-none';

/** Claves del catálogo i18n de cada variante: borrador o no publicada, y suspendida por la plataforma. */
export const STORE_UNAVAILABLE_COPY = {
  unavailable: { title: 'storefront.unavailable.title', description: 'storefront.unavailable.description' },
  suspended: { title: 'storefront.suspended.title', description: 'storefront.suspended.description' },
} as const;
