import type { components } from '../api/schema';

export type StoreProductDetail = components['schemas']['StoreProductDetail'];
export type StoreProductSummary = components['schemas']['StoreProductSummary'];
export type StoreCategory = components['schemas']['StoreCategory'];

export type Money = {
  amount: number;
  currency: string;
  formatted: string;
};

export type Variant = {
  id: string;
  sku: string;
  name?: string;
  attributes: Record<string, string>;
  price: Money;
  stock: number;
  isAvailable: boolean;
};

export type ProductImage = {
  url: string;
  alt: string;
};

export type ProductSpecification = {
  name: string;
  value: string;
};

export type Product = {
  id: string;
  name: string;
  slug: string;
  descriptionHtml: string;
  seoTitle: string;
  seoDescription: string;
  priceCop: number;
  price: Money;
  previousPriceCop?: number | null;
  previousPrice?: Money;
  images: ProductImage[];
  imageUrl?: string;
  variants: Variant[];
  isAvailable: boolean;
  stock: number;
  category?: {
    id: string;
    name: string;
    slug: string;
  };
  specifications: ProductSpecification[];
  relatedProducts: ProductSummary[];
  estimatedDelivery?: string;
};

export type ProductSummary = {
  id: string;
  name: string;
  slug: string;
  priceCop: number;
  price: Money;
  previousPriceCop?: number | null;
  previousPrice?: Money;
  isAvailable: boolean;
  imageUrl: string;
};

export type Cart = {
  id: string;
  lines: CartLine[];
  subtotalCop: number;
  totalCop: number;
  taxAmountCop: number;
};

export type CartLine = {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  imageUrl?: string;
  variantId?: string | null;
  variantName?: string | null;
  quantity: number;
  unitPriceCop: number;
  totalPriceCop: number;
  stock?: number;
};
