import type { components } from '@salepilot/contract';
import type {
  AppearanceVersionRecord,
  MediaAssetRecord,
  PolicyVersionRecord,
  StoreAppearance,
  StoreRutFileRecord,
  StoreDeliveryOption,
  StoreManualPayments,
  StorePolicies,
  StorePurchaseRules,
  StoreSettingsChange,
  StoreSettingsRecord,
} from '../domain/types.js';

export interface Clock {
  now(): Date;
}

/** Configuración de la tienda de cada negocio. Toda consulta por negocio lleva `tenantId`; `slug` es único entre todos. */
export interface StoreSettingsStore {
  findByTenant(tenantId: string): Promise<StoreSettingsRecord | null>;
  /** Lectura pública por subdominio. */
  findBySlug(slug: string): Promise<StoreSettingsRecord | null>;
  /**
   * Crea la configuración inicial si el negocio no tiene. `slug_taken` si otro negocio ya usa ese slug (se reintenta con
   * otro); `exists` si el negocio ya la tenía (otra petición la creó antes).
   */
  insert(record: StoreSettingsRecord): Promise<'created' | 'slug_taken' | 'exists'>;
  /**
   * Guarda los cambios solo si la versión guardada es `change.version` (control de concurrencia); `conflict` si cambió.
   * Sube la versión y, si las políticas cambiaron, su versión y fecha.
   */
  applyChange(tenantId: string, change: StoreSettingsChange, now: Date): Promise<StoreSettingsRecord | 'conflict' | 'missing'>;
  setPurchaseRules(tenantId: string, rules: StorePurchaseRules, now: Date): Promise<StoreSettingsRecord | 'missing'>;
  setManualPayments(tenantId: string, payments: StoreManualPayments, now: Date): Promise<StoreSettingsRecord | 'missing'>;
  /** Reemplaza la lista de opciones de entrega. Sube la versión, como las reglas de compra y los pagos. */
  setDeliveryOptions(tenantId: string, options: StoreDeliveryOption[], now: Date): Promise<StoreSettingsRecord | 'missing'>;
  /** Publica (la apariencia vigente pasa a ser la publicada) o vuelve a borrador. Sube la versión. */
  setStatus(tenantId: string, status: 'published' | 'draft', now: Date): Promise<StoreSettingsRecord | 'missing'>;
  /**
   * Publica las políticas solo si siguen en `policiesVersion`. No sube la versión general: el resto del formulario del
   * panel sigue siendo válido.
   */
  setPolicies(tenantId: string, policies: StorePolicies, policiesVersion: number, now: Date): Promise<StoreSettingsRecord | 'conflict' | 'missing'>;
  /** Guarda los enlaces externos sin crear versión de las políticas. */
  setPolicyLinks(
    tenantId: string,
    links: Pick<StoreSettingsChange, 'pqrChannelUrl' | 'termsUrl' | 'privacyUrl'>,
    policiesVersion: number,
    now: Date,
  ): Promise<StoreSettingsRecord | 'conflict' | 'missing'>;
  /** Restaura un contenido como versión nueva solo si la configuración sigue en `version`. */
  restorePolicies(tenantId: string, policies: StorePolicies, version: number, now: Date): Promise<StoreSettingsRecord | 'conflict' | 'missing'>;
  setExtension(tenantId: string, extensionId: string, enabled: boolean, now: Date): Promise<StoreSettingsRecord | 'missing'>;
}

/** Lo que la tienda pública necesita saber de la agenda. */
export interface BookingDirectory {
  bookableIds(tenantId: string): Promise<ReadonlySet<string>>;
  infoFor(tenantId: string, productId: string): Promise<components['schemas']['StoreBookingInfo'] | null>;
}

/** Historial inmutable de las políticas. Un registro por negocio y número de versión. */
export interface PolicyVersionStore {
  insertIfAbsent(record: PolicyVersionRecord): Promise<void>;
  /** Las más recientes primero. */
  list(tenantId: string, limit: number): Promise<PolicyVersionRecord[]>;
  find(tenantId: string, id: string): Promise<PolicyVersionRecord | null>;
}

/**
 * Apariencia de la tienda: borrador, publicación con versiones, biblioteca de medios, RUT y recorrido de ayuda.
 * Toda consulta lleva `tenantId`. Cada cambio del borrador o de la publicación sube `version` de la configuración.
 */
export interface AppearanceStore {
  /** Guarda el borrador solo si la versión guardada es `version`; `conflict` si otra persona guardó antes. */
  saveDraft(tenantId: string, appearance: StoreAppearance, version: number, now: Date): Promise<StoreSettingsRecord | 'conflict' | 'missing'>;
  /** Promueve el borrador a publicado y crea una versión; conserva las últimas `keep`. Solo si la configuración sigue en `settingsVersion` (el borrador validado). */
  publishDraft(
    tenantId: string,
    settingsVersion: number,
    version: AppearanceVersionRecord,
    keep: number,
    now: Date,
  ): Promise<StoreSettingsRecord | 'conflict' | 'missing'>;
  listVersions(tenantId: string): Promise<AppearanceVersionRecord[]>;
  findVersion(tenantId: string, versionId: string): Promise<AppearanceVersionRecord | null>;
  /** Reemplaza el borrador por `appearance` solo si la versión guardada es `version`; no toca lo publicado. */
  restoreDraft(tenantId: string, appearance: StoreAppearance, version: number, now: Date): Promise<StoreSettingsRecord | 'conflict' | 'missing'>;
  addMedia(asset: MediaAssetRecord): Promise<void>;
  listMedia(tenantId: string, limit: number): Promise<MediaAssetRecord[]>;
  setRutFile(tenantId: string, file: StoreRutFileRecord, now: Date): Promise<StoreSettingsRecord | 'missing'>;
  /** Preferencia por persona: si terminó u omitió el recorrido de ayuda. */
  getTourCompleted(tenantId: string, userId: string): Promise<boolean>;
  setTourCompleted(tenantId: string, userId: string, completed: boolean, now: Date): Promise<void>;
}

/** Imágenes y archivos de la tienda. El almacenamiento concreto (disco, R2) lo decide `compose.ts`. */
export interface StoreFiles {
  uploadImage(tenantId: string, folder: string, bytes: Buffer): Promise<{ url: string; width: number; height: number }>;
  isOwnImageUrl(url: string): boolean;
  /** Guarda un archivo privado bajo `{tenantId}/rut/`. Devuelve su clave. */
  putPrivate(tenantId: string, folder: string, extension: string, contentType: string, bytes: Buffer): Promise<string>;
  /** Dirección temporal (minutos) para leer un archivo privado. */
  readUrl(key: string, expiresSeconds: number): Promise<string>;
}

/** Nombre de una persona del negocio, para el rastro de publicaciones. Lo implementa el módulo de acceso vía `compose.ts`. */
export interface PeopleDirectory {
  nameOf(userId: string): Promise<string | null>;
}

/** Estado de las pasarelas de cobro del negocio (sin llaves). Lo implementa el módulo de pagos vía `compose.ts`. */
export interface PaymentProviderDirectory {
  list(tenantId: string): Promise<Array<components['schemas']['StorePaymentProvider']>>;
}

/** Nombre del negocio, para el slug inicial. Lo implementa el módulo de acceso vía `compose.ts`. */
export interface TenantDirectory {
  nameOf(tenantId: string): Promise<string | null>;
  /** `true` si la plataforma suspendió el negocio (Control Plane): la tienda pública no opera. */
  isSuspended(tenantId: string): Promise<boolean>;
}

/** Exige que el negocio pueda escribir (plan vigente). Lo implementa el módulo de planes vía `compose.ts`. */
export interface WriteGate {
  requireWritable(tenantId: string): Promise<void>;
}

export type StoreSort = 'price_asc' | 'price_desc' | 'newest' | 'popular';

export interface PublicVariant {
  id: string;
  sku: string;
  title: string;
  priceCop: number;
  compareAtPriceCop: number | null;
  quantity: number;
  options: string[];
}

/** Producto tal como lo ve la tienda pública: solo los `active`. */
export interface PublicProduct {
  id: string;
  slug: string;
  title: string;
  descriptionHtml: string;
  seoTitle: string;
  seoDescription: string;
  categoryId: string | null;
  images: Array<{ url: string; altText: string }>;
  optionNames: string[];
  variants: PublicVariant[];
  trackInventory: boolean;
  tax: { applies: boolean; ratePercentage: number };
  createdAt: Date;
}

export interface PublicCategory {
  id: string;
  name: string;
  image: { url: string; altText: string } | null;
  /** Productos activos de la categoría. */
  count: number;
}

export interface ProductQuery {
  /** Búsqueda ya normalizada. */
  text?: string;
  categoryId?: string;
  sort: StoreSort;
  limit: number;
  /** Cursor opaco que devolvió la página anterior. */
  cursor?: string;
}

export interface ProductPage {
  items: PublicProduct[];
  next: string | null;
}

export interface Facet {
  name: string;
  key: string;
  options: Array<{ value: string; label: string; count: number }>;
}

/**
 * Lectura pública del catálogo. La implementa el módulo de catálogo (que es el dueño de los datos) y `compose.ts` la
 * conecta aquí: este módulo nunca importa sus internos. Todas las consultas se acotan por negocio y por `active`.
 */
export interface StorefrontCatalog {
  listProducts(tenantId: string, query: ProductQuery): Promise<ProductPage>;
  priceRange(tenantId: string, query: Pick<ProductQuery, 'text' | 'categoryId'>): Promise<{ minCop: number; maxCop: number }>;
  facets(tenantId: string, query: Pick<ProductQuery, 'text' | 'categoryId'>): Promise<Facet[]>;
  findBySlug(tenantId: string, slug: string): Promise<PublicProduct | null>;
  findById(tenantId: string, id: string): Promise<PublicProduct | null>;
  related(tenantId: string, product: PublicProduct, limit: number): Promise<PublicProduct[]>;
  categories(tenantId: string): Promise<PublicCategory[]>;
  suggest(tenantId: string, text: string, limit: number): Promise<{ products: PublicProduct[]; categories: PublicCategory[] }>;
  hasVisibleProduct(tenantId: string): Promise<boolean>;
}
