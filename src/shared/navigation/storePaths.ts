/**
 * Rutas públicas de la tienda: única fuente. El router (`STORE_PATHS`) usa los patrones y el resto del
 * código construye enlaces con `storePath`, así renombrar una ruta se hace en un solo lugar.
 * Solo contiene identificadores de ruta, no texto visible.
 */
import { fillPath } from './pathBuilder';

export const STORE_ROUTE = {
  home: '/',
  category: 'c/:slug',
  search: 'search',
  product: 'p/:slug',
  cart: 'cart',
  checkout: 'checkout/:id',
  checkoutResult: 'checkout/result',
  order: 'order/:id',
  booking: 'reservas/:id',
  waitlist: 'espera/:id',
  policies: 'politicas',
  policy: 'politicas/:key',
  notFound: '*',
} as const;

/** Parámetro de búsqueda con el texto que escribió la persona. */
export const STORE_QUERY_PARAM = 'q';

const fill = fillPath;

export const storePath = {
  home: (): string => STORE_ROUTE.home,
  category: (slug: string): string => fill(STORE_ROUTE.category, { slug }),
  search: (query?: string): string => {
    const base = fill(STORE_ROUTE.search, {});
    return query ? `${base}?${STORE_QUERY_PARAM}=${encodeURIComponent(query)}` : base;
  },
  product: (slugOrId: string, conversationId?: string | null): string => {
    const base = fill(STORE_ROUTE.product, { slug: slugOrId });
    return conversationId ? `${base}?conversationId=${encodeURIComponent(conversationId)}` : base;
  },
  cart: (): string => fill(STORE_ROUTE.cart, {}),
  checkout: (id: string): string => fill(STORE_ROUTE.checkout, { id }),
  checkoutResult: (): string => fill(STORE_ROUTE.checkoutResult, {}),
  order: (id: string): string => fill(STORE_ROUTE.order, { id }),
  booking: (id: string): string => fill(STORE_ROUTE.booking, { id }),
  waitlist: (id: string): string => fill(STORE_ROUTE.waitlist, { id }),
  policies: (): string => fill(STORE_ROUTE.policies, {}),
  policy: (key: string): string => fill(STORE_ROUTE.policy, { key }),
} as const;
