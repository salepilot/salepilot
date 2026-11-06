import { mapToMoney, type ProductSummary } from '@/shared/commerce';
import type { TranslationKey } from '@/shared/i18n/types';
import {
  PREVIEW_SAMPLE_BASE_PRICE_COP,
  PREVIEW_SAMPLE_CATEGORY_COUNT,
  PREVIEW_SAMPLE_COUNT,
  PREVIEW_SAMPLE_PRICE_STEP_COP,
  PREVIEW_SAMPLE_PRODUCT_IMAGE,
} from './appearancePreview.constants';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

const sampleProduct = (number: number, name: string): ProductSummary => {
  const priceCop = PREVIEW_SAMPLE_BASE_PRICE_COP + number * PREVIEW_SAMPLE_PRICE_STEP_COP;
  return {
    id: `preview-${number}`,
    name,
    slug: `preview-${number}`,
    priceCop,
    price: mapToMoney(priceCop),
    previousPriceCop: null,
    isAvailable: true,
    imageUrl: PREVIEW_SAMPLE_PRODUCT_IMAGE,
  };
};

/** Catálogo de ejemplo para la vista previa: la apariencia se diseña sin depender de que la tienda tenga productos. */
export const createPreviewProducts = (t: Translate): ProductSummary[] =>
  Array.from({ length: PREVIEW_SAMPLE_COUNT }, (_, index) =>
    sampleProduct(index + 1, t('storeSettings.appearance.sampleProduct', { number: index + 1 })),
  );

export const createPreviewCategories = (t: Translate) =>
  Array.from({ length: PREVIEW_SAMPLE_CATEGORY_COUNT }, (_, index) => ({
    id: `preview-cat-${index + 1}`,
    name: t('storeSettings.appearance.sampleCategory', { number: index + 1 }),
    slug: `preview-cat-${index + 1}`,
    count: PREVIEW_SAMPLE_COUNT,
  }));

export const toPreviewProductsData = (items: ProductSummary[]) => ({
  items,
  nextCursor: undefined,
  facets: [],
  priceRange: { minCop: 0, maxCop: 0 },
});
