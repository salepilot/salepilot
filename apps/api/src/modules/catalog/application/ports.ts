import type { CategoryRecord, CollectionRecord, ProductRecord, ProductStatus } from '../domain/types.js';

export interface Clock {
  now(): Date;
}

export interface ProductFilters {
  /** Búsqueda ya normalizada (minúsculas y sin tildes). */
  q?: string;
  status?: ProductStatus;
  categoryId?: string;
  collectionId?: string;
}

/** Posición en el listado: el último producto de la página anterior (orden por creación, del más nuevo al más viejo). */
export interface ProductCursor {
  createdAt: Date;
  id: string;
}

export interface ProductPage {
  items: ProductRecord[];
  next: ProductCursor | null;
}

/** Productos del negocio. Toda consulta lleva `tenantId` y los índices empiezan por él. */
export interface StockPlan {
  keep: readonly string[];
  expect: ReadonlyArray<{ variantId: string; quantity: number }>;
}

export interface ProductStore {
  /** `slug_taken` o `sku_taken` (con el SKU en conflicto) si un índice único lo impide. */
  insert(record: ProductRecord): Promise<'created' | 'slug_taken' | { skuTaken: string | null }>;
  find(tenantId: string, id: string): Promise<ProductRecord | null>;
  /** Cuáles de estos slugs o ids ya son de un producto (para validar una importación). */
  findExisting(tenantId: string, query: { slugs: readonly string[]; ids: readonly string[] }): Promise<Array<{ id: string; slug: string }>>;
  /**
   * Reemplaza el contenido del producto sin pisar el inventario: las variantes de `stock.keep` conservan la cantidad
   * guardada (las ventas ocurridas mientras se editaba) y las de `stock.expect` solo cambian si la cantidad sigue siendo
   * la esperada (`stock_changed` si no). Devuelve lo que quedó guardado.
   */
  replace(record: ProductRecord, stock: StockPlan): Promise<ProductRecord | 'missing' | 'stock_changed' | 'slug_taken' | { skuTaken: string | null }>;
  remove(tenantId: string, id: string): Promise<boolean>;
  /** Paginación por cursor (nunca `skip`): el costo no crece con la página. */
  list(tenantId: string, filters: ProductFilters, limit: number, cursor: ProductCursor | null): Promise<ProductPage>;
  count(tenantId: string, filters: ProductFilters): Promise<number>;
  /** Cambia el estado de los productos del negocio que existan y devuelve cuántos encontró. */
  setStatus(
    tenantId: string,
    ids: readonly string[],
    status: ProductStatus,
    now: Date,
    options?: { requireTax?: boolean },
  ): Promise<number>;
  /**
   * Suma `delta` a la variante de forma atómica solo si el resultado queda entre 0 y `maxQuantity`, y deja el
   * rastro del ajuste. `rejected` cuando el resultado se saldría del rango; `variant_missing` si la variante no existe.
   */
  adjustInventory(input: {
    tenantId: string;
    productId: string;
    variantId: string;
    delta: number;
    reason: string;
    userId: string;
    maxQuantity: number;
    now: Date;
  }): Promise<ProductRecord | 'product_missing' | 'variant_missing' | 'rejected'>;
  countByCategory(tenantId: string, categoryId: string): Promise<number>;
  /** Quita la colección de los productos que la tenían. */
  removeCollectionFromProducts(tenantId: string, collectionId: string, now: Date): Promise<void>;
  collectionCounts(tenantId: string): Promise<ReadonlyMap<string, number>>;
}

export interface TaxonomyStore {
  listCategories(tenantId: string): Promise<CategoryRecord[]>;
  listCollections(tenantId: string): Promise<CollectionRecord[]>;
  findCategory(tenantId: string, id: string): Promise<CategoryRecord | null>;
  findCollection(tenantId: string, id: string): Promise<CollectionRecord | null>;
  /** Cuántos de los ids existen en el negocio (para validar `categoryId` y `collectionIds`). */
  countCollections(tenantId: string, ids: readonly string[]): Promise<number>;
  /** `name_taken` si ya hay una con ese nombre (sin distinguir mayúsculas ni tildes). */
  insertCategory(record: CategoryRecord): Promise<'created' | 'name_taken'>;
  updateCategory(record: CategoryRecord): Promise<boolean | 'name_taken'>;
  deleteCategory(tenantId: string, id: string): Promise<boolean>;
  insertCollection(record: CollectionRecord): Promise<'created' | 'name_taken'>;
  updateCollection(record: CollectionRecord): Promise<boolean | 'name_taken'>;
  deleteCollection(tenantId: string, id: string): Promise<boolean>;
}

/** Imágenes de producto y categoría. El almacenamiento concreto (disco, S3, R2) lo decide `compose.ts`. */
export interface ImageService {
  upload(tenantId: string, folder: string, bytes: Buffer): Promise<{ url: string; width: number; height: number }>;
  isOwnUrl(url: string): boolean;
}

/** Cuáles de unos archivos subidos (por clave) siguen en uso en el catálogo del negocio. */
export interface ImageReferences {
  referencedKeys(tenantId: string, keys: readonly string[]): Promise<ReadonlySet<string>>;
}

/** Archivos de imágenes que el trabajo de limpieza recorre y borra. Los implementa el almacenamiento de archivos. */
export interface ImageFiles {
  list(prefix: string, options?: { cursor?: string; limit?: number }): Promise<{ items: Array<{ key: string; modifiedAt: Date }>; next: string | null }>;
  remove(key: string): Promise<void>;
}

/** Limpia el HTML de la descripción con una lista blanca de etiquetas (la misma de `SafeHtml` del front). */
export interface HtmlSanitizer {
  sanitize(html: string): string;
}

/** Exige que el negocio pueda escribir (plan vigente). Lo implementa el módulo de planes vía `compose.ts`. */
export interface WriteGate {
  requireWritable(tenantId: string): Promise<void>;
}
