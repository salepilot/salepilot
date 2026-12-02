import type { CartLineItem } from '@/shared/ui/commerce/organisms/CartLines';
import type { FilterFacet } from '@/shared/ui/commerce/organisms/FiltersPanel';
import { SORT_KEYS } from '@/shared/ui/commerce/organisms/sort.constants';

/** Datos de muestra para los organismos en vivo (sin imágenes externas: la CSP no las permite en el catálogo). */
export const DS_SAMPLE_CART_LINES: CartLineItem[] = [
  { id: 'ds-line-1', productId: 'ds-p1', productName: 'Camiseta básica', variantName: 'Talla M', quantity: 2, unitPriceCop: 45000, totalPriceCop: 90000, stock: 8 },
  { id: 'ds-line-2', productId: 'ds-p2', productName: 'Gorra deportiva', quantity: 1, unitPriceCop: 32000, totalPriceCop: 32000, stock: 3 },
];

export const DS_SAMPLE_GALLERY = [
  { url: '', alt: 'Vista frontal' },
  { url: '', alt: 'Vista lateral' },
  { url: '', alt: 'Detalle' },
];

export const DS_SAMPLE_FACETS: FilterFacet[] = [
  {
    key: 'color',
    name: 'Color',
    options: [
      { value: 'negro', label: 'Negro', count: 12 },
      { value: 'blanco', label: 'Blanco', count: 7 },
    ],
  },
  {
    key: 'talla',
    name: 'Talla',
    options: [
      { value: 'm', label: 'M', count: 9 },
      { value: 'l', label: 'L', count: 5 },
    ],
  },
];

export const DS_SAMPLE_INITIAL_SORT = SORT_KEYS.popular;
export const DS_SAMPLE_TAB_IDS = { first: 'first', second: 'second' } as const;
/** Valores del filtro de muestra de la hoja de filtros (no son texto de la interfaz). */
export const DS_SAMPLE_FILTER_VALUES = { all: 'all', on: 'on' } as const;
