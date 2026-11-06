import type { components } from '@/shared/api';
import type { Product, ProductImage, ProductSpecification, ProductSummary, Variant } from '@/shared/commerce/types';
import type { StoreAppearance, StorefrontLayoutId } from '@/shared/storefront-theme';

export type StorefrontProduct = Product;
export type StorefrontProductSummary = ProductSummary;
export type StorefrontProductVariant = Variant;
export type StorefrontProductImage = ProductImage;
export type StorefrontProductSpecification = ProductSpecification;
export type StorefrontCategory = components['schemas']['StoreCategory'];
export type StorefrontTenantMetadata = Pick<components['schemas']['StoreConfig'], 'businessName' | 'currency'>;

export interface StorefrontTemplateContext {
  tenant: StorefrontTenantMetadata;
  appearance: StoreAppearance;
  categories: readonly StorefrontCategory[];
  products: readonly StorefrontProductSummary[];
}

export interface StorefrontTemplateSelection {
  layoutId: StorefrontLayoutId;
  context: StorefrontTemplateContext;
}
