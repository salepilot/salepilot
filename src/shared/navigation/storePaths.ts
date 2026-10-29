/**
 * Rutas públicas de la tienda: única fuente. El router (`STORE_PATHS`) usa los patrones y el resto del
 * código construye enlaces con `storePath`, así renombrar una ruta se hace en un solo lugar.
 * Solo contiene identificadores de ruta, no texto visible.
 */
export const STORE_ROUTE = {
  home: '/',
  category: 'c/:slug',
  search: 'search',
  product: 'p/:slug',
  cart: 'cart',
  checkout: 'checkout/:id',
  checkoutResult: 'checkout/result',
  order: 'order/:id',
  policy: 'politicas/:key',
  notFound: '*',
} as const;

/** Parámetro de búsqueda con el texto que escribió la persona. */
export const STORE_QUERY_PARAM = 'q';

const fill = (pattern: string, params: Record<string, string>): string =>
  `/${pattern.replace(/:(\w+)/g, (_match, name: string) => encodeURIComponent(params[name] ?? ''))}`;

export const storePath = {
  home: (): string => STORE_ROUTE.home,
  category: (slug: string): string => fill(STORE_ROUTE.category, { slug }),
  search: (query?: string): string => {
    const base = fill(STORE_ROUTE.search, {});
    return query ? `${base}?${STORE_QUERY_PARAM}=${encodeURIComponent(query)}` : base;
  },
  product: (slugOrId: string): string => fill(STORE_ROUTE.product, { slug: slugOrId }),
  cart: (): string => fill(STORE_ROUTE.cart, {}),
  checkout: (id: string): string => fill(STORE_ROUTE.checkout, { id }),
  checkoutResult: (): string => fill(STORE_ROUTE.checkoutResult, {}),
  order: (id: string): string => fill(STORE_ROUTE.order, { id }),
  policy: (key: string): string => fill(STORE_ROUTE.policy, { key }),
} as const;
