import type {
  CatalogCategory,
  CatalogCollection,
  CatalogProduct,
  CatalogProductInput,
  CatalogProductStatus,
} from '@/shared/api';

export interface CatalogProductFilters {
  search: string;
  status: CatalogProductStatus | '';
  categoryId: string;
  collectionId: string;
}

export interface CatalogProductsPage {
  items: CatalogProduct[];
  nextCursor: string | null;
  total: number;
}

export interface CatalogTaxonomy {
  categories: CatalogCategory[];
  collections: CatalogCollection[];
}

export interface CatalogInventoryAdjustment {
  id: string;
  variantId: string;
  delta: number;
  reason: string;
}

export interface CatalogBulkUpdate {
  productIds: string[];
  action: 'activate' | 'draft' | 'archive';
}

export interface CatalogImportResult {
  importedCount: number;
  errors: { row: number; message: string }[];
}

export interface SaveCatalogProduct {
  id?: string;
  product: CatalogProductInput;
}
