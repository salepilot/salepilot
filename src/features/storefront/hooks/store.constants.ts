import { STORE_QUERY_PARAM } from '@/shared/navigation';
/** Nombres de parámetros de URL y valores fijos de la tienda (identificadores, no texto visible). */
export const STORE_SEARCH_PARAMS = {
  category: 'category',
  query: STORE_QUERY_PARAM,
  sort: 'sort',
  cursor: 'cursor',
  variant: 'variant',
} as const;

/** Parámetros de la URL que no son filtros de facets. */
export const NON_FILTER_PARAMS: readonly string[] = [
  STORE_SEARCH_PARAMS.sort,
  STORE_SEARCH_PARAMS.cursor,
  STORE_SEARCH_PARAMS.query,
  STORE_SEARCH_PARAMS.category,
];

export const SORT_VALUES = ['popular', 'newest', 'price_asc', 'price_desc'] as const;
export type SortValue = (typeof SORT_VALUES)[number];
export const DEFAULT_SORT: SortValue = 'popular';

export const TENANT_TYPOGRAPHY = 'system';

export const CART_ERROR_CODES = {
  outOfStock: 'out_of_stock',
  priceChanged: 'price_changed',
} as const;

export const HOME_LIST_NAME = 'inicio_destacados';

/** Clases del logo decorativo del hero (no cambian con el tema, solo su tamaño). */
export const HERO_LOGO_IMAGE_CLASS = 'h-12 md:h-14 w-auto object-contain';

/** Clave i18n del error genérico al cargar un listado. */
export const LISTING_ERROR_KEY = 'errors.network' as const;
