export const commerceKeys = {
  /** Prefijo de todas las listas de productos (para valores por defecto de la vista previa). */
  productsAll: ['products'] as const,
  products: (params: unknown) => ['products', params] as const,
  listing: (params: unknown) => ['listing', params] as const,
  /** Prefijo de todas las fichas de producto (para valores por defecto de la vista previa). */
  productAll: ['product'] as const,
  product: (slug: string) => ['product', slug] as const,
  productById: (id: string) => ['product', 'id', id] as const,
  categories: ['categories'] as const,
  searchSuggestions: (q: string) => ['search-suggestions', q] as const,
  /** Prefijo de todas las configuraciones de tienda (para invalidar cualquier host). */
  storeConfigAll: ['store-config'] as const,
  /** La configuración pública depende del host/slug: cada tienda tiene su propia entrada. */
  storeConfig: (tenantKey: string) => [...commerceKeys.storeConfigAll, tenantKey] as const,
  cartAll: ['cart'] as const,
  cart: (cartId: string | null) => ['cart', cartId] as const,
  /** Prefijo de la disponibilidad pública de reservas (tienda), para invalidarla desde la agenda. */
  storeBookingAvailabilityAll: ['store-booking-availability'] as const,
};
