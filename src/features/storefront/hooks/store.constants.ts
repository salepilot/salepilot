import { STORE_QUERY_PARAM } from '@/shared/navigation';
/** Nombres de parámetros de URL y valores fijos de la tienda (identificadores, no texto visible). */
export const STORE_SEARCH_PARAMS = {
  category: 'category',
  query: STORE_QUERY_PARAM,
  sort: 'sort',
  cursor: 'cursor',
  variant: 'variant',
  /** Conversación del asesor que originó la reserva; se conserva para marcarla como `assistant`. */
  conversationId: 'conversationId',
} as const;

/** Parámetros de la URL que no son filtros de facets. */
export const NON_FILTER_PARAMS: readonly string[] = [
  STORE_SEARCH_PARAMS.sort,
  STORE_SEARCH_PARAMS.cursor,
  STORE_SEARCH_PARAMS.query,
  STORE_SEARCH_PARAMS.category,
  // Escenario de desarrollo (`?mock=`); nunca es un filtro de catálogo.
  'mock',
  // Configuración publicada que transporta el mock entre el panel y el host de la tienda.
  'mockstore',
];

export const SORT_VALUES = ['popular', 'newest', 'price_asc', 'price_desc'] as const;
export type SortValue = (typeof SORT_VALUES)[number];
export const DEFAULT_SORT: SortValue = 'popular';

export const CART_ERROR_CODES = {
  outOfStock: 'out_of_stock',
  priceChanged: 'price_changed',
} as const;

/** Códigos de error del servidor al crear o completar el checkout. */
export const CHECKOUT_ERROR_CODES = {
  minimumOrderNotMet: 'minimum_order_not_met',
} as const;

export const HOME_LIST_NAME = 'inicio_destacados';
export const MONOPRODUCT_LIST_NAME = 'inicio_monoproducto';

/** Clave i18n del error genérico al cargar un listado. */
export const LISTING_ERROR_KEY = 'errors.network' as const;

/** Alto del esqueleto de la portada del inicio por plantilla (el de la portada real, para que no salte al cargar). */
export const HOME_SKELETON_HERO = {
  essential: 'h-32 md:h-40',
  showcase: 'h-72 md:h-96',
  services: 'h-80 lg:h-72',
} as const;

/** Parámetro del enlace de confirmación de una reserva o de la lista de espera (se cambia por una sesión y se quita de la dirección). */
export const BOOKING_TOKEN_PARAM = 'token';

/** Qué citas cancelar en una serie recurrente. */
export const CANCEL_SCOPES = ['single', 'this_and_future'] as const;
