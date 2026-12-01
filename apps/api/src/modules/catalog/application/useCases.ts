import { z } from 'zod';
import {
  categoryInUse,
  invalidFile,
  nameTaken,
  notFound,
  skuTaken,
  slugTaken,
  stockChanged,
  validationFailed,
  type FieldError,
} from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import {
  CATALOG_LIMITS,
  cleanTags,
  isAcceptedImageUrl,
  normalizeTax,
  normalizeText,
  validateProductInput,
  validateTax,
} from '../domain/rules.js';
import type {
  CategoryImage,
  CategoryRecord,
  CollectionRecord,
  CollectionView,
  ProductInput,
  ProductRecord,
  ProductStatus,
  ProductTax,
  Variant,
} from '../domain/types.js';
import type {
  Clock,
  HtmlSanitizer,
  ImageService,
  ProductCursor,
  ProductFilters,
  ProductStore,
  StockPlan,
  TaxonomyStore,
  WriteGate,
} from './ports.js';

export interface Actor {
  userId: string;
  tenantId: string;
}

export interface CatalogDeps {
  products: ProductStore;
  taxonomy: TaxonomyStore;
  images: ImageService;
  sanitizer: HtmlSanitizer;
  gate: WriteGate;
  clock: Clock;
}

const IMAGE_FOLDER = 'catalog';

// ---------------------------------------------------------------------------
// Cursor: valor opaco; el cliente no lo construye ni lo interpreta.
// ---------------------------------------------------------------------------

const cursorSchema = z.object({ c: z.iso.datetime(), i: z.string().min(1).max(100) });

const encodeCursor = (cursor: ProductCursor): string =>
  Buffer.from(JSON.stringify({ c: cursor.createdAt.toISOString(), i: cursor.id })).toString('base64url');

const decodeCursor = (raw: string): ProductCursor => {
  try {
    const parsed = cursorSchema.parse(JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')));
    return { createdAt: new Date(parsed.c), id: parsed.i };
  } catch {
    throw validationFailed([{ field: 'cursor', error: 'El cursor no es válido.' }]);
  }
};

// ---------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------

export interface ListInput {
  q?: string;
  status?: ProductStatus;
  categoryId?: string;
  collectionId?: string;
  cursor?: string;
  limit: number;
}

export interface ProductList {
  items: ProductRecord[];
  nextCursor: string | null;
  total: number;
}

const toFilters = (input: ListInput): ProductFilters => {
  const q = input.q === undefined ? '' : normalizeText(input.q.slice(0, CATALOG_LIMITS.maxQueryLength));
  return {
    ...(q.length > 0 ? { q } : {}),
    ...(input.status ? { status: input.status } : {}),
    ...(input.categoryId ? { categoryId: input.categoryId } : {}),
    ...(input.collectionId ? { collectionId: input.collectionId } : {}),
  };
};

export const listProducts = async (deps: CatalogDeps, actor: Actor, input: ListInput): Promise<ProductList> => {
  const filters = toFilters(input);
  const cursor = input.cursor ? decodeCursor(input.cursor) : null;
  const [page, total] = await Promise.all([
    deps.products.list(actor.tenantId, filters, input.limit, cursor),
    deps.products.count(actor.tenantId, filters),
  ]);
  return { items: page.items, nextCursor: page.next ? encodeCursor(page.next) : null, total };
};

export const getProduct = async (deps: CatalogDeps, actor: Actor, id: string): Promise<ProductRecord> => {
  const product = await deps.products.find(actor.tenantId, id);
  if (!product) {
    throw notFound();
  }
  return product;
};

/** Categoría y colecciones deben existir en ESTE negocio: un id de otro negocio es un error de validación. */
const checkTaxonomy = async (deps: CatalogDeps, tenantId: string, input: ProductInput): Promise<FieldError[]> => {
  const problems: FieldError[] = [];
  if (input.categoryId !== null && !(await deps.taxonomy.findCategory(tenantId, input.categoryId))) {
    problems.push({ field: 'categoryId', error: 'La categoría no existe.' });
  }
  if (input.collectionIds.length > 0 && (await deps.taxonomy.countCollections(tenantId, input.collectionIds)) !== input.collectionIds.length) {
    problems.push({ field: 'collectionIds', error: 'Alguna colección no existe.' });
  }
  return problems;
};

const conflictFrom = (result: 'slug_taken' | { skuTaken: string | null }): never => {
  throw result === 'slug_taken' ? slugTaken() : skuTaken(result.skuTaken);
};

/** Variantes con id: las existentes conservan el suyo (el carrito y los ajustes siguen valiendo); las nuevas lo reciben. */
const resolveVariants = (input: ProductInput, existing: readonly Variant[] | null): { variants: Variant[]; problems: FieldError[] } => {
  const known = new Map((existing ?? []).map((variant) => [variant.id, variant]));
  const problems: FieldError[] = [];
  const used = new Set<string>();
  const variants = input.variants.map((variant, index): Variant => {
    let id: string;
    if (variant.id === undefined) {
      id = newId('var');
    } else if (!known.has(variant.id) || used.has(variant.id)) {
      problems.push({ field: `variants.${index}.id`, error: 'La variante no pertenece a este producto.' });
      id = variant.id;
    } else {
      id = variant.id;
    }
    used.add(id);
    return {
      id,
      title: variant.title.trim(),
      sku: variant.sku.trim(),
      priceCop: variant.priceCop,
      compareAtPriceCop: variant.compareAtPriceCop,
      quantity: variant.quantity,
      options: variant.options.map((option) => option.trim()),
    };
  });
  return { variants, problems };
};

/**
 * Qué hacer con el inventario de las variantes que ya existían. Quien no cambió la cantidad no la toca; quien la cambió
 * debe haber partido de la cantidad que sigue guardada.
 */
const stockPlanFor = (input: ProductInput, existing: readonly Variant[]): StockPlan => {
  const known = new Set(existing.map((variant) => variant.id));
  const keep: string[] = [];
  const expect: Array<{ variantId: string; quantity: number }> = [];
  for (const variant of input.variants) {
    if (variant.id === undefined || !known.has(variant.id)) continue;
    if (variant.baseQuantity === undefined || variant.baseQuantity === variant.quantity) keep.push(variant.id);
    else expect.push({ variantId: variant.id, quantity: variant.baseQuantity });
  }
  return { keep, expect };
};

const fieldsFrom = (deps: CatalogDeps, input: ProductInput) => ({
  title: input.title.trim(),
  slug: input.slug,
  // Se limpia siempre en el servidor: nada de HTML del cliente llega a la base ni a la tienda sin pasar por aquí.
  descriptionHtml: deps.sanitizer.sanitize(input.descriptionHtml),
  status: input.status,
  categoryId: input.categoryId,
  collectionIds: input.collectionIds,
  tags: cleanTags(input.tags),
  images: input.images.map((image) => ({ url: image.url, altText: image.altText.trim() })),
  seoTitle: input.seoTitle.trim(),
  seoDescription: input.seoDescription.trim(),
  optionNames: input.optionNames.map((name) => name.trim()),
  trackInventory: input.trackInventory,
});

/** Impuesto efectivo: el enviado (normalizado), el que ya tenía si se omitió, o ninguno en un producto nuevo. */
const taxFor = (input: ProductInput, existing: ProductTax | null): ProductTax | null => {
  if (input.tax === undefined) return existing;
  return input.tax === null ? null : normalizeTax(input.tax);
};

/** Los problemas que tendría el alta de un producto, sin guardar nada (validación en seco de una importación). */
export const productProblems = async (deps: CatalogDeps, tenantId: string, input: ProductInput): Promise<FieldError[]> => [
  ...validateProductInput(input, deps.images.isOwnUrl),
  ...validateTax(input.tax ?? null, input.status),
  ...(await checkTaxonomy(deps, tenantId, input)),
  ...resolveVariants(input, null).problems,
];

export const createProduct = async (deps: CatalogDeps, actor: Actor, input: ProductInput): Promise<ProductRecord> => {
  await deps.gate.requireWritable(actor.tenantId);
  const tax = taxFor(input, null);
  const problems = [
    ...validateProductInput(input, deps.images.isOwnUrl),
    ...validateTax(input.tax ?? null, input.status),
    ...(await checkTaxonomy(deps, actor.tenantId, input)),
  ];
  const { variants, problems: variantProblems } = resolveVariants(input, null);
  // Un producto nuevo no puede traer ids de variante: no hay a quién pertenezcan.
  if (problems.length + variantProblems.length > 0) {
    throw validationFailed([...problems, ...variantProblems]);
  }

  const now = deps.clock.now();
  const record: ProductRecord = {
    id: newId('prd'),
    tenantId: actor.tenantId,
    ...fieldsFrom(deps, input),
    tax,
    variants,
    createdAt: now,
    updatedAt: now,
  };
  const result = await deps.products.insert(record);
  return result === 'created' ? record : conflictFrom(result);
};

export const updateProduct = async (
  deps: CatalogDeps,
  actor: Actor,
  id: string,
  input: ProductInput,
): Promise<ProductRecord> => {
  await deps.gate.requireWritable(actor.tenantId);
  const existing = await deps.products.find(actor.tenantId, id);
  if (!existing) {
    throw notFound();
  }
  const tax = taxFor(input, existing.tax);
  const problems = [
    ...validateProductInput(input, deps.images.isOwnUrl),
    ...validateTax(input.tax === undefined ? existing.tax : input.tax, input.status),
    ...(await checkTaxonomy(deps, actor.tenantId, input)),
  ];
  const { variants, problems: variantProblems } = resolveVariants(input, existing.variants);
  if (problems.length + variantProblems.length > 0) {
    throw validationFailed([...problems, ...variantProblems]);
  }

  const record: ProductRecord = {
    ...existing,
    ...fieldsFrom(deps, input),
    tax,
    variants,
    updatedAt: deps.clock.now(),
  };
  const result = await deps.products.replace(record, stockPlanFor(input, existing.variants));
  if (result === 'missing') {
    throw notFound();
  }
  if (result === 'stock_changed') {
    throw stockChanged();
  }
  return typeof result === 'object' && 'id' in result ? result : conflictFrom(result);
};

export const deleteProduct = async (deps: CatalogDeps, actor: Actor, id: string): Promise<void> => {
  await deps.gate.requireWritable(actor.tenantId);
  if (!(await deps.products.remove(actor.tenantId, id))) {
    throw notFound();
  }
};

export type BulkAction = 'activate' | 'draft' | 'archive';

const STATUS_OF_ACTION: Readonly<Record<BulkAction, ProductStatus>> = {
  activate: 'active',
  draft: 'draft',
  archive: 'archived',
};

/** Ids que no existen en el negocio se ignoran (no filtran la existencia de productos ajenos); `updatedCount` dice cuántos cambiaron. */
export const bulkUpdateProducts = async (
  deps: CatalogDeps,
  actor: Actor,
  input: { productIds: readonly string[]; action: BulkAction },
): Promise<number> => {
  await deps.gate.requireWritable(actor.tenantId);
  const ids = [...new Set(input.productIds)];
  if (ids.length > CATALOG_LIMITS.maxBulk) {
    throw validationFailed([{ field: 'productIds', error: `Máximo ${CATALOG_LIMITS.maxBulk} productos por acción.` }]);
  }
  // Activar en masa solo activa lo que ya tiene impuesto definido; el resto se omite (la cuenta devuelta lo refleja).
  return deps.products.setStatus(actor.tenantId, ids, STATUS_OF_ACTION[input.action], deps.clock.now(), {
    requireTax: input.action === 'activate',
  });
};

export const adjustInventory = async (
  deps: CatalogDeps,
  actor: Actor,
  productId: string,
  input: { variantId: string; delta: number; reason: string },
): Promise<ProductRecord> => {
  await deps.gate.requireWritable(actor.tenantId);
  const reason = input.reason.trim();
  const problems: FieldError[] = [];
  if (input.delta === 0) {
    problems.push({ field: 'delta', error: 'El ajuste no puede ser 0.' });
  }
  if (reason.length < 3) {
    problems.push({ field: 'reason', error: 'Explica el motivo del ajuste.' });
  }
  if (problems.length > 0) {
    throw validationFailed(problems);
  }

  const product = await deps.products.find(actor.tenantId, productId);
  if (!product) {
    throw notFound();
  }
  if (!product.trackInventory) {
    throw validationFailed([{ field: 'variantId', error: 'Este producto no controla inventario.' }]);
  }

  const result = await deps.products.adjustInventory({
    tenantId: actor.tenantId,
    productId,
    variantId: input.variantId,
    delta: input.delta,
    reason,
    userId: actor.userId,
    maxQuantity: CATALOG_LIMITS.maxQuantity,
    now: deps.clock.now(),
  });
  if (result === 'product_missing') {
    throw notFound();
  }
  if (result === 'variant_missing') {
    throw validationFailed([{ field: 'variantId', error: 'La variante no pertenece a este producto.' }]);
  }
  if (result === 'rejected') {
    throw validationFailed([{ field: 'delta', error: 'El inventario no puede quedar por debajo de 0 ni superar el máximo.' }]);
  }
  return result;
};

// ---------------------------------------------------------------------------
// Imágenes
// ---------------------------------------------------------------------------

export const uploadImage = async (
  deps: CatalogDeps,
  actor: Actor,
  bytes: Buffer,
): Promise<{ url: string; width: number; height: number }> => {
  await deps.gate.requireWritable(actor.tenantId);
  if (bytes.length === 0) {
    throw invalidFile('El archivo está vacío.');
  }
  return deps.images.upload(actor.tenantId, IMAGE_FOLDER, bytes);
};

// ---------------------------------------------------------------------------
// Categorías y colecciones
// ---------------------------------------------------------------------------

export interface Taxonomy {
  categories: CategoryRecord[];
  collections: CollectionView[];
}

export const getTaxonomy = async (deps: CatalogDeps, actor: Actor): Promise<Taxonomy> => {
  const [categories, collections, counts] = await Promise.all([
    deps.taxonomy.listCategories(actor.tenantId),
    deps.taxonomy.listCollections(actor.tenantId),
    deps.products.collectionCounts(actor.tenantId),
  ]);
  return {
    categories,
    collections: collections.map((collection) => ({ ...collection, productCount: counts.get(collection.id) ?? 0 })),
  };
};

const checkCategoryImage = (deps: CatalogDeps, image: CategoryImage | null): void => {
  if (!image) {
    return;
  }
  const problems: FieldError[] = [];
  if (!isAcceptedImageUrl(image.url, deps.images.isOwnUrl)) {
    problems.push({ field: 'image.url', error: 'La imagen debe ser una dirección https o un archivo subido.' });
  }
  if (image.altText.trim().length === 0) {
    problems.push({ field: 'image.altText', error: 'Describe la imagen con un texto alternativo.' });
  }
  if (problems.length > 0) {
    throw validationFailed(problems);
  }
};

const cleanName = (name: string): string => {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw validationFailed([{ field: 'name', error: 'Este campo es obligatorio.' }]);
  }
  return trimmed;
};

const cleanImage = (image: CategoryImage | null | undefined): CategoryImage | null =>
  image ? { url: image.url, altText: image.altText.trim() } : null;

export const createCategory = async (
  deps: CatalogDeps,
  actor: Actor,
  input: { name: string; image?: CategoryImage | null },
): Promise<CategoryRecord> => {
  await deps.gate.requireWritable(actor.tenantId);
  const image = cleanImage(input.image);
  checkCategoryImage(deps, image);
  const record: CategoryRecord = { id: newId('cat'), tenantId: actor.tenantId, name: cleanName(input.name), image };
  if ((await deps.taxonomy.insertCategory(record)) === 'name_taken') {
    throw nameTaken();
  }
  return record;
};

export const updateCategory = async (
  deps: CatalogDeps,
  actor: Actor,
  id: string,
  input: { name: string; image?: CategoryImage | null },
): Promise<CategoryRecord> => {
  await deps.gate.requireWritable(actor.tenantId);
  if (!(await deps.taxonomy.findCategory(actor.tenantId, id))) {
    throw notFound();
  }
  const image = cleanImage(input.image);
  checkCategoryImage(deps, image);
  const record: CategoryRecord = { id, tenantId: actor.tenantId, name: cleanName(input.name), image };
  const result = await deps.taxonomy.updateCategory(record);
  if (result === 'name_taken') {
    throw nameTaken();
  }
  if (!result) {
    throw notFound();
  }
  return record;
};

export const deleteCategory = async (deps: CatalogDeps, actor: Actor, id: string): Promise<void> => {
  await deps.gate.requireWritable(actor.tenantId);
  if (!(await deps.taxonomy.findCategory(actor.tenantId, id))) {
    throw notFound();
  }
  const inUse = await deps.products.countByCategory(actor.tenantId, id);
  if (inUse > 0) {
    throw categoryInUse(inUse);
  }
  await deps.taxonomy.deleteCategory(actor.tenantId, id);
};

export const createCollection = async (
  deps: CatalogDeps,
  actor: Actor,
  input: { name: string },
): Promise<CollectionView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const record: CollectionRecord = { id: newId('col'), tenantId: actor.tenantId, name: cleanName(input.name) };
  if ((await deps.taxonomy.insertCollection(record)) === 'name_taken') {
    throw nameTaken();
  }
  return { ...record, productCount: 0 };
};

export const updateCollection = async (
  deps: CatalogDeps,
  actor: Actor,
  id: string,
  input: { name: string },
): Promise<CollectionView> => {
  await deps.gate.requireWritable(actor.tenantId);
  if (!(await deps.taxonomy.findCollection(actor.tenantId, id))) {
    throw notFound();
  }
  const record: CollectionRecord = { id, tenantId: actor.tenantId, name: cleanName(input.name) };
  const result = await deps.taxonomy.updateCollection(record);
  if (result === 'name_taken') {
    throw nameTaken();
  }
  if (!result) {
    throw notFound();
  }
  const counts = await deps.products.collectionCounts(actor.tenantId);
  return { ...record, productCount: counts.get(id) ?? 0 };
};

/** Los productos solo pierden la pertenencia; no se borran. */
export const deleteCollection = async (deps: CatalogDeps, actor: Actor, id: string): Promise<void> => {
  await deps.gate.requireWritable(actor.tenantId);
  if (!(await deps.taxonomy.deleteCollection(actor.tenantId, id))) {
    throw notFound();
  }
  await deps.products.removeCollectionFromProducts(actor.tenantId, id, deps.clock.now());
};
