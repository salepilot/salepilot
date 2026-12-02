import type { components } from '@salepilot/contract';

type Schemas = components['schemas'];

export type StoreAppearance = Schemas['StoreAppearance'];
export type StoreTemplateId = StoreAppearance['templateId'];
export type StoreFontPairId = StoreAppearance['fontPairId'];
export type StoreRadius = StoreAppearance['radius'];
export type StoreDensity = StoreAppearance['density'];
export type StoreSectionKey = StoreAppearance['sections'][number]['key'];
export const STORE_SECTION_KEYS = ['hero', 'banners', 'categories', 'featured', 'story', 'how_it_works', 'testimonials', 'partners', 'faq', 'contact', 'policies'] as const satisfies readonly StoreSectionKey[];
export type StoreAppearanceImage = Schemas['StoreAppearanceImage'];
export type StoreImageKind = 'logo' | 'hero' | 'story';
export type StoreBanner = Schemas['StoreBanner'];
export type StoreBannerStyle = StoreBanner['style'];
export type StoreBannerTarget = NonNullable<StoreBanner['ctaTarget']>;

/** Superficie clara de la tienda (--color-surface en src/index.css): la tienda no tiene modo oscuro. */
export const STORE_SURFACE_COLOR = '#fcfcfd';
export const CONTRAST_TEXT_LIGHT = '#ffffff';
export const CONTRAST_TEXT_DARK = '#111827';

/** WCAG 2.2 AA: texto normal y componentes de interfaz. */
export const MIN_TEXT_CONTRAST = 4.5;
export const MIN_UI_CONTRAST = 3;

export const IMAGE_ACCEPTED_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_ALT_MAX_LENGTH = 160;

export type StoreAppearanceContent = StoreAppearance['content'];

/** Límites de los textos del negocio; los mismos del contrato. */
export const CONTENT_LIMITS = {
  announcement: 120,
  faqItems: 6,
  testimonialItems: 3,
  partnerItems: 6,
  bannerItems: 3,
  bannerTitle: 60,
  bannerText: 140,
  bannerCta: 24,
  partnerName: 60,
  testimonialQuote: 200,
  testimonialAuthor: 60,
  faqQuestion: 100,
  faqAnswer: 400,
  heroTitle: 80,
  heroSubtitle: 160,
  storyTitle: 80,
  storyBody: 600,
  steps: 4,
  stepTitle: 60,
  stepDescription: 160,
} as const;

/** Estilos de banner promocional y destinos internos que puede abrir su botón (nunca una URL externa). */
export const STORE_BANNER_STYLES = ['image_text', 'text', 'image'] as const satisfies readonly StoreBannerStyle[];
export const STORE_BANNER_TARGETS = ['catalog', 'shipping', 'returns', 'warranty', 'withdrawal', 'paymentReversal', 'terms', 'privacy', 'pqr'] as const satisfies readonly StoreBannerTarget[];

/** Estilos de portada que ofrece el editor; `template` deja decidir a la plantilla. */
export const STORE_HERO_VARIANTS = ['template', 'compact', 'banner', 'image', 'split'] as const satisfies readonly StoreAppearance['heroVariant'][];

/** Órdenes iniciales del catálogo que ofrece el editor (los mismos que entiende la API). */
export const STORE_LISTING_SORTS = ['popular', 'newest', 'price_asc', 'price_desc'] as const satisfies readonly StoreAppearance['listing']['defaultSort'][];

export const STORE_RADII: readonly StoreRadius[] = ['none', 'sm', 'md', 'lg'];
export const STORE_DENSITIES: readonly StoreDensity[] = ['compact', 'comfortable'];

/** Rutas de campo, iguales a las de `details.fields` del 422 del servidor. */
export const APPEARANCE_FIELD = {
  primary: 'appearance.colors.primary',
  accent: 'appearance.colors.accent',
  sections: 'appearance.sections',
  testimonialsConfirmed: 'appearance.content.testimonialsConfirmed',
} as const;

/** Atributos que la tienda lleva en su elemento raíz para que el CSS y las plantillas reaccionen. */
export const APPEARANCE_ATTRIBUTE = {
  template: 'data-store-template',
  layout: 'data-store-layout',
  density: 'data-store-density',
} as const;
