import type { QueryClient } from '@tanstack/react-query';
import { commerceKeys, mapToMoney, type Product, type ProductSummary } from '@/shared/commerce';
import type { TranslationKey } from '@/shared/i18n/types';
import { PREVIEW_CATEGORY_SLUG_PREFIX, PREVIEW_PRODUCT_SLUG_PREFIX } from '@/shared/storefront-theme';
import {
  PREVIEW_SAMPLE_BASE_PRICE_COP,
  PREVIEW_SAMPLE_CATEGORY_COUNT,
  PREVIEW_SAMPLE_COUNT,
  PREVIEW_SAMPLE_PRICE_STEP_COP,
  PREVIEW_SAMPLE_PRODUCT_IMAGE,
  PREVIEW_PRODUCT_SORT,
} from './appearancePreview.constants';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

const sampleProduct = (number: number, name: string): ProductSummary => {
  const priceCop = PREVIEW_SAMPLE_BASE_PRICE_COP + number * PREVIEW_SAMPLE_PRICE_STEP_COP;
  return {
    id: `${PREVIEW_PRODUCT_SLUG_PREFIX}${number}`,
    name,
    slug: `${PREVIEW_PRODUCT_SLUG_PREFIX}${number}`,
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
    id: `${PREVIEW_CATEGORY_SLUG_PREFIX}${index + 1}`,
    name: t('storeSettings.appearance.sampleCategory', { number: index + 1 }),
    slug: `${PREVIEW_CATEGORY_SLUG_PREFIX}${index + 1}`,
    count: PREVIEW_SAMPLE_COUNT,
  }));

export const toPreviewProductsData = (items: ProductSummary[]) => ({
  items,
  nextCursor: undefined,
  facets: [],
  priceRange: { minCop: 0, maxCop: 0 },
});

const PREVIEW_FALLBACK_CATEGORY_ID = 'preview-cat-1';

const previewCategory = (
  categories: ReturnType<typeof createPreviewCategories>,
  index: number,
): { id: string; name: string; slug: string } => {
  const category = categories[index % Math.max(categories.length, 1)];
  return category
    ? { id: category.id, name: category.name, slug: category.slug }
    : { id: PREVIEW_FALLBACK_CATEGORY_ID, name: '', slug: PREVIEW_FALLBACK_CATEGORY_ID };
};

const createPreviewProductDetail = (
  product: ProductSummary,
  related: ProductSummary[],
  category: { id: string; name: string; slug: string },
): Product => ({
  id: product.id,
  name: product.name,
  slug: product.slug,
  descriptionHtml: `<p>${product.name}</p>`,
  seoTitle: product.name,
  seoDescription: '',
  priceCop: product.priceCop,
  price: product.price,
  previousPriceCop: null,
  images: [{ url: product.imageUrl, alt: product.name }],
  imageUrl: product.imageUrl,
  variants: [],
  isAvailable: true,
  stock: 10,
  category,
  specifications: [],
  relatedProducts: related,
  booking: null,
});

export const createPreviewProductDetails = (
  products: ProductSummary[],
  categories: ReturnType<typeof createPreviewCategories>,
): Record<string, Product> =>
  Object.fromEntries(
    products.map((product, index) => [
      product.slug,
      createPreviewProductDetail(
        product,
        products.filter((candidate) => candidate.id !== product.id),
        previewCategory(categories, index),
      ),
    ]),
  );

/**
 * Siembra la caché de la vista previa con categorías, listados y fichas de ejemplo. Así la persona puede navegar
 * por la tienda dentro del iframe sin consultar `/store/*` ni depender de que la tienda esté publicada.
 */
export const seedPreviewCatalog = (
  queryClient: QueryClient,
  products: ProductSummary[],
  categories: ReturnType<typeof createPreviewCategories>,
): void => {
  const listing = toPreviewProductsData(products);
  const details = createPreviewProductDetails(products, categories);

  queryClient.setQueryDefaults(commerceKeys.productsAll, { staleTime: Infinity });
  queryClient.setQueryDefaults(commerceKeys.productAll, { staleTime: Infinity });
  queryClient.setQueryData(commerceKeys.categories, categories);
  queryClient.setQueryData(commerceKeys.products({ sort: PREVIEW_PRODUCT_SORT }), listing);
  queryClient.setQueryData(commerceKeys.products(undefined), listing);
  for (const category of categories) {
    queryClient.setQueryData(commerceKeys.products({ category: category.slug }), listing);
  }
  for (const [slug, detail] of Object.entries(details)) {
    queryClient.setQueryData(commerceKeys.product(slug), detail);
  }
};
