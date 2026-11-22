import type { components } from '@salepilot/contract';
import { notFound, storeSuspended, storeUnavailable } from '../../../shared/errors.js';
import { includedTaxCop } from '../../../shared/tax.js';
import { DEFAULT_ESTIMATED_DELIVERY, STORE_LIMITS, normalizeSearch, slugFromHost, slugifyStoreName } from '../domain/rules.js';
import type { StoreSettingsRecord } from '../domain/types.js';
import type { PublicCategory, PublicProduct, StoreSort } from './ports.js';
import type { StoreDeps } from './settingsUseCases.js';

export type StoreConfigView = components['schemas']['StoreConfig'];
export type StoreCategoryView = components['schemas']['StoreCategory'];
export type StoreProductSummaryView = components['schemas']['StoreProductSummary'];
export type StoreProductDetailView = components['schemas']['StoreProductDetail'];

/**
 * El negocio sale del host de la petición (`<slug>.<dominio>`), nunca del cuerpo ni de la URL. Desconocida, en borrador
 * o suspendida: el mismo 404 `store_unavailable`, sin revelar cuál de los casos es.
 */
export const resolvePublishedStore = async (deps: StoreDeps, host: string): Promise<StoreSettingsRecord> => {
  const slug = slugFromHost(host, deps.storeDomains);
  const store = slug ? await deps.settings.findBySlug(slug) : null;
  if (!store || store.status !== 'published') throw storeUnavailable();
  // Suspendida por la plataforma: 503 con el canal de atención que el vendedor ya publica; no hay compra ni carrito.
  if (await deps.tenants.isSuspended(store.tenantId)) {
    throw storeSuspended({
      name: store.legalData.companyName.trim() || (await deps.tenants.nameOf(store.tenantId)) || store.slug,
      supportEmail: store.legalData.supportEmail,
      phone: store.legalData.phone,
    });
  }
  return store;
};

export const getStoreConfig = async (deps: StoreDeps, host: string): Promise<StoreConfigView> => {
  const store = await resolvePublishedStore(deps, host);
  const businessName = store.legalData.companyName.trim() || (await deps.tenants.nameOf(store.tenantId)) || store.slug;
  return {
    purchaseRules: store.purchaseRules,
    // Lo que ve el público es lo publicado, no el borrador del editor.
    appearance: store.publishedAppearance,
    businessName,
    currency: 'COP',
    // Los precios del catálogo ya incluyen el impuesto (`shared/tax`): el servidor lo declara, el front no lo supone.
    taxIncluded: true,
    policies: store.policies,
    policiesVersion: store.policiesVersion,
    policiesUpdatedAt: store.policiesUpdatedAt ? store.policiesUpdatedAt.toISOString() : null,
    // El RUT es solo del panel: nunca sale por la API pública.
    legalData: {
      companyName: store.legalData.companyName,
      nit: store.legalData.nit,
      address: store.legalData.address,
      phone: store.legalData.phone,
      supportEmail: store.legalData.supportEmail,
      ...(store.legalData.taxRegime ? { taxRegime: store.legalData.taxRegime } : {}),
    },
    pqrChannelUrl: store.pqrChannelUrl,
    termsUrl: store.termsUrl,
    privacyUrl: store.privacyUrl,
    assistant: {
      enabled: store.assistant.enabled,
      displayName: store.assistant.displayName,
      welcomeMessage: store.assistant.welcomeMessage,
      avatarUrl: store.assistant.avatarUrl,
      chatStyle: store.assistant.chatStyle,
    },
  };
};

const toCategoryView = (category: PublicCategory): StoreCategoryView => ({
  id: category.id,
  name: category.name,
  slug: slugifyStoreName(category.name),
  count: category.count,
  image: category.image,
});

/** Categorías con productos visibles; las vacías no se ofrecen al público. */
export const listStoreCategories = async (
  deps: StoreDeps,
  host: string,
): Promise<{ items: StoreCategoryView[]; nextCursor: null }> => {
  const store = await resolvePublishedStore(deps, host);
  const categories = await deps.catalog.categories(store.tenantId);
  return { items: categories.filter((category) => category.count > 0).map(toCategoryView), nextCursor: null };
};

const isAvailable = (product: PublicProduct): boolean =>
  !product.trackInventory || product.variants.some((variant) => variant.quantity > 0);

const minPrice = (product: PublicProduct): number => Math.min(...product.variants.map((variant) => variant.priceCop));

/** El precio anterior es el mayor «precio de comparación» de la variante más barata, si es mayor que el precio. */
const previousPrice = (product: PublicProduct): number | null => {
  const cheapest = [...product.variants].sort((a, b) => a.priceCop - b.priceCop)[0];
  return cheapest?.compareAtPriceCop && cheapest.compareAtPriceCop > cheapest.priceCop ? cheapest.compareAtPriceCop : null;
};

/** Más de una variante vendible: hay que elegir antes de agregar. Con una sola (la predeterminada) se agrega directo. */
const requiresVariantSelection = (product: PublicProduct): boolean => product.variants.length > 1;
const hasVariants = (product: PublicProduct): boolean => product.variants.length > 1 || product.optionNames.length > 0;

const toSummary = (product: PublicProduct): StoreProductSummaryView => ({
  hasVariants: hasVariants(product),
  requiresVariantSelection: requiresVariantSelection(product),
  id: product.id,
  name: product.title,
  slug: product.slug,
  priceCop: minPrice(product),
  previousPriceCop: previousPrice(product),
  isAvailable: isAvailable(product),
  imageUrl: product.images[0]?.url ?? '',
});

export interface StoreProductsQuery {
  q?: string | undefined;
  category?: string | undefined;
  sort?: StoreSort | undefined;
  cursor?: string | undefined;
}

export const listStoreProducts = async (deps: StoreDeps, host: string, query: StoreProductsQuery) => {
  const store = await resolvePublishedStore(deps, host);
  const text = normalizeSearch((query.q ?? '').slice(0, STORE_LIMITS.maxQueryLength));
  const filter: { text?: string; categoryId?: string } = text ? { text } : {};

  let emptyBecauseUnknownCategory = false;
  if (query.category) {
    const categories = await deps.catalog.categories(store.tenantId);
    const match = categories.find((category) => slugifyStoreName(category.name) === query.category);
    if (match) filter.categoryId = match.id;
    else emptyBecauseUnknownCategory = true;
  }
  if (emptyBecauseUnknownCategory) {
    return { items: [], nextCursor: null, facets: [], priceRange: { minCop: 0, maxCop: 0 }, didYouMean: null };
  }

  // «Popular» no tiene datos de ventas todavía (llegan con los pedidos): hasta entonces es lo más reciente.
  const sort = query.sort ?? store.publishedAppearance.listing.defaultSort;
  const [page, priceRange, facets] = await Promise.all([
    deps.catalog.listProducts(store.tenantId, { ...filter, sort, limit: STORE_LIMITS.pageSize, ...(query.cursor ? { cursor: query.cursor } : {}) }),
    deps.catalog.priceRange(store.tenantId, filter),
    deps.catalog.facets(store.tenantId, filter),
  ]);
  return { items: page.items.map(toSummary), nextCursor: page.next, facets, priceRange, didYouMean: null };
};

/** IVA incluido en el precio, con la tarifa que la persona definió en el producto (`shared/tax`). */
const taxBreakdownOf = (product: PublicProduct, priceCop: number) => {
  const rate = product.tax.applies ? product.tax.ratePercentage : 0;
  return { includedTaxCop: includedTaxCop(priceCop, rate), taxRatePercentage: rate };
};

const availabilityOf = (product: PublicProduct): StoreProductDetailView['availabilityStatus'] => {
  if (!product.trackInventory) return 'in_stock';
  const total = product.variants.reduce((sum, variant) => sum + variant.quantity, 0);
  if (total <= 0) return 'out_of_stock';
  return total <= STORE_LIMITS.lowStockThreshold ? 'low_stock' : 'in_stock';
};

const toDetail = async (deps: StoreDeps, store: StoreSettingsRecord, product: PublicProduct): Promise<StoreProductDetailView> => {
  const related = store.publishedAppearance.product.showRelated
    ? await deps.catalog.related(store.tenantId, product, STORE_LIMITS.relatedLimit)
    : [];
  const price = minPrice(product);
  return {
    id: product.id,
    name: product.title,
    slug: product.slug,
    descriptionHtml: product.descriptionHtml,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    priceCop: price,
    previousPriceCop: previousPrice(product),
    taxBreakdown: taxBreakdownOf(product, price),
    availabilityStatus: availabilityOf(product),
    estimatedDelivery: DEFAULT_ESTIMATED_DELIVERY,
    images: product.images.map((image) => ({ url: image.url, altText: image.altText })),
    variants: product.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      attributes: Object.fromEntries(
        variant.options.map((value, index) => [product.optionNames[index] ?? `Opción ${index + 1}`, value]),
      ),
      priceCop: variant.priceCop,
      isAvailable: !product.trackInventory || variant.quantity > 0,
    })),
    relatedProducts: related.map(toSummary),
  };
};

export const getStoreProductBySlug = async (deps: StoreDeps, host: string, slug: string): Promise<StoreProductDetailView> => {
  const store = await resolvePublishedStore(deps, host);
  const product = await deps.catalog.findBySlug(store.tenantId, slug);
  if (!product) throw notFound();
  return toDetail(deps, store, product);
};

export const getStoreProductById = async (deps: StoreDeps, host: string, id: string): Promise<StoreProductDetailView> => {
  const store = await resolvePublishedStore(deps, host);
  const product = await deps.catalog.findById(store.tenantId, id);
  if (!product) throw notFound();
  return toDetail(deps, store, product);
};

export const getStoreSuggestions = async (deps: StoreDeps, host: string, q: string) => {
  const store = await resolvePublishedStore(deps, host);
  const text = normalizeSearch(q.slice(0, STORE_LIMITS.maxQueryLength));
  if (text.length === 0) return { products: [], categories: [] };
  const found = await deps.catalog.suggest(store.tenantId, text, STORE_LIMITS.suggestionsLimit);
  return {
    products: found.products.map((product) => ({
      id: product.id,
      name: product.title,
      slug: product.slug,
      priceCop: minPrice(product),
      imageUrl: product.images[0]?.url ?? '',
    })),
    categories: found.categories.map((category) => ({
      id: category.id,
      name: category.name,
      slug: slugifyStoreName(category.name),
    })),
  };
};
