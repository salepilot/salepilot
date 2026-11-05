import {
  AGE_LABELS,
  CATEGORY_SEEDS,
  COLLECTION_SEEDS,
  PRODUCT_SEEDS,
  photoUrls,
  type ProductSeed,
} from './jugueteria/catalog';
import { MOCK_TENANT_ID } from './jugueteria/constants';
import { pexelsUrl } from './jugueteria/images';

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  price: number;
  priceCop: number;
  compareAtPrice?: number;
  compareAtPriceCop?: number;
  stock: number;
  attributes: Record<string, string>;
}

export interface ProductFixture {
  id: string;
  tenantId: string;
  name: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  price: number;
  priceCop: number;
  compareAtPrice?: number;
  compareAtPriceCop?: number;
  images: string[];
  inStock: boolean;
  stock: number;
  variants: ProductVariant[];
  tags: string[];
  status: 'draft' | 'active' | 'archived';
  categoryId: string | null;
  collectionIds: string[];
  optionNames: string[];
  trackInventory: boolean;
  seoTitle: string;
  seoDescription: string;
  createdAt: string;
  updatedAt: string;
}

const DAY_MS = 86400000;
const HOUR_MS = 3600000;

const categoryName = (id: ProductSeed['category']): string => CATEGORY_SEEDS.find((category) => category.id === id)?.name ?? '';

const comparePrice = (seed: ProductSeed) =>
  seed.compareAtPriceCop === undefined ? {} : { compareAtPrice: seed.compareAtPriceCop, compareAtPriceCop: seed.compareAtPriceCop };

const buildVariants = (seed: ProductSeed, id: string, index: number): ProductVariant[] => {
  if (seed.variants === undefined || seed.variants.length === 0) {
    return [
      {
        id: `${id}_v1`,
        sku: `JUG-${1000 + index}`,
        name: 'Único',
        price: seed.priceCop,
        priceCop: seed.priceCop,
        ...comparePrice(seed),
        stock: seed.stock ?? 0,
        attributes: {},
      },
    ];
  }
  const optionKey = (seed.optionName ?? 'Opción').toLowerCase();
  return seed.variants.map((variant, position) => {
    const price = variant.priceCop ?? seed.priceCop;
    return {
      id: `${id}_v${position + 1}`,
      sku: `JUG-${1000 + index}-${position + 1}`,
      name: variant.label,
      price,
      priceCop: price,
      ...comparePrice(seed),
      stock: variant.stock,
      attributes: { [optionKey]: variant.label },
    };
  });
};

const buildProduct = (seed: ProductSeed, index: number, copy: number): ProductFixture => {
  const position = copy * PRODUCT_SEEDS.length + index;
  const id = `prod_${1000 + position}`;
  const variants = buildVariants(seed, id, index);
  const stock = variants.reduce((total, variant) => total + variant.stock, 0);
  const hasOptions = seed.variants !== undefined && seed.variants.length > 0;

  return {
    id,
    tenantId: MOCK_TENANT_ID,
    name: seed.name,
    title: seed.name,
    slug: copy === 0 ? seed.slug : `${seed.slug}-${copy + 1}`,
    description: seed.descriptionHtml ?? `<p>${seed.summary}</p><p>Edad recomendada: ${AGE_LABELS[seed.age]}.</p>`,
    category: categoryName(seed.category),
    price: seed.priceCop,
    priceCop: seed.priceCop,
    ...comparePrice(seed),
    images: photoUrls(seed),
    inStock: stock > 0,
    stock,
    variants,
    tags: [`edad:${seed.age}`, categoryName(seed.category).toLowerCase(), ...(seed.service ? ['servicio'] : [])],
    status: seed.status ?? 'active',
    categoryId: seed.category,
    collectionIds: seed.collections ? [...seed.collections] : [],
    optionNames: hasOptions ? [seed.optionName ?? 'Opción'] : [],
    trackInventory: !seed.service,
    seoTitle: seed.name.slice(0, 70),
    seoDescription: seed.summary.slice(0, 160),
    createdAt: new Date(Date.now() - position * DAY_MS).toISOString(),
    updatedAt: new Date(Date.now() - position * HOUR_MS).toISOString(),
  };
};

/** Catálogo de La Juguetería. `copies` > 1 lo repite (id y slug distintos) para probar rendimiento. */
export const createProductsFixture = (copies = 1): ProductFixture[] =>
  Array.from({ length: copies }, (_, copy) => PRODUCT_SEEDS.map((seed, index) => buildProduct(seed, index, copy))).flat();

export const productsFixture: ProductFixture[] = createProductsFixture();

export const categoriesFixture = CATEGORY_SEEDS.map((category) => ({
  id: category.id,
  name: category.name,
  slug: category.slug,
  image: { url: pexelsUrl(category.imagePhoto, 640, 1), altText: category.name },
  productCount: productsFixture.filter((product) => product.categoryId === category.id && product.status === 'active').length,
}));

export const collectionsFixture = COLLECTION_SEEDS.map((collection) => ({ ...collection }));
