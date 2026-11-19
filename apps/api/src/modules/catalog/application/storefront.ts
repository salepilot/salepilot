/**
 * Lectura pública del catálogo (la que usa la tienda). El módulo de catálogo es el dueño de los datos: la tienda
 * declara su propio puerto con esta misma forma y `compose.ts` los conecta, así ningún módulo importa los internos del
 * otro. Todo se acota por negocio y por productos `active`.
 */
export type StorefrontSort = 'price_asc' | 'price_desc' | 'newest' | 'popular';

export interface StorefrontVariant {
  id: string;
  sku: string;
  title: string;
  priceCop: number;
  compareAtPriceCop: number | null;
  quantity: number;
  options: string[];
}

export interface StorefrontProduct {
  id: string;
  slug: string;
  title: string;
  descriptionHtml: string;
  seoTitle: string;
  seoDescription: string;
  categoryId: string | null;
  images: Array<{ url: string; altText: string }>;
  optionNames: string[];
  variants: StorefrontVariant[];
  trackInventory: boolean;
  /** Impuesto definido a mano: la tienda solo expone productos que lo tienen. */
  tax: { applies: boolean; ratePercentage: number };
  createdAt: Date;
}

export interface StorefrontCategory {
  id: string;
  name: string;
  image: { url: string; altText: string } | null;
  count: number;
}

export interface StorefrontQuery {
  text?: string;
  categoryId?: string;
  sort: StorefrontSort;
  limit: number;
  cursor?: string;
}

export interface StorefrontFacet {
  name: string;
  key: string;
  options: Array<{ value: string; label: string; count: number }>;
}

export interface StorefrontReader {
  listProducts(tenantId: string, query: StorefrontQuery): Promise<{ items: StorefrontProduct[]; next: string | null }>;
  priceRange(tenantId: string, query: Pick<StorefrontQuery, 'text' | 'categoryId'>): Promise<{ minCop: number; maxCop: number }>;
  facets(tenantId: string, query: Pick<StorefrontQuery, 'text' | 'categoryId'>): Promise<StorefrontFacet[]>;
  findBySlug(tenantId: string, slug: string): Promise<StorefrontProduct | null>;
  findById(tenantId: string, id: string): Promise<StorefrontProduct | null>;
  /** Varios productos visibles por id en una consulta (el carrito). Los que no se pueden vender no vienen. */
  findByIds(tenantId: string, ids: readonly string[]): Promise<StorefrontProduct[]>;
  related(tenantId: string, product: StorefrontProduct, limit: number): Promise<StorefrontProduct[]>;
  categories(tenantId: string): Promise<StorefrontCategory[]>;
  suggest(tenantId: string, text: string, limit: number): Promise<{ products: StorefrontProduct[]; categories: StorefrontCategory[] }>;
  hasVisibleProduct(tenantId: string): Promise<boolean>;
}
