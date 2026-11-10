import type { TranslationKey } from '@/shared/i18n/types';
import type { SettingField } from './field';
import type { TemplatePage } from './template';

/** Tipos estables de las secciones integradas. Un tema futuro puede añadir más al registro. */
export const SECTION_TYPES = {
  hero: 'hero',
  imageBanner: 'image_banner',
  categoryList: 'category_list',
  featuredProducts: 'featured_products',
  imageText: 'image_text',
  howItWorks: 'how_it_works',
  testimonials: 'testimonials',
  partners: 'partners',
  faq: 'faq',
  contact: 'contact',
  policyHighlights: 'policy_highlights',
  socialMedia: 'social_media',
  productInfo: 'product_info',
  productDescription: 'product_description',
  productRelated: 'product_related',
  collectionListing: 'collection_listing',
  searchResults: 'search_results',
  notFoundMessage: 'not_found_message',
  cartContents: 'cart_contents',
} as const;

export type SectionType = (typeof SECTION_TYPES)[keyof typeof SECTION_TYPES];

export interface BlockDefinition {
  type: string;
  nameKey: TranslationKey;
  settings: readonly SettingField[];
  /** Máximo de bloques de este tipo dentro de una sección. */
  limit?: number;
}

export interface SectionPreset {
  nameKey: TranslationKey;
  settings: Record<string, string | number | boolean | null>;
  blocks?: readonly { type: string; settings: Record<string, string | number | boolean | null> }[];
}

export interface SectionSchema {
  type: string;
  nameKey: TranslationKey;
  /** Páginas donde el negocio puede usar la sección. */
  enabledOn: readonly TemplatePage[];
  /** Máximo de instancias de esta sección en una plantilla. */
  limit?: number;
  settings: readonly SettingField[];
  blocks?: readonly BlockDefinition[];
  maxBlocks?: number;
  presets?: readonly SectionPreset[];
  /** Una sección de sistema no se puede quitar ni desactivar (p. ej. el resumen legal). */
  locked?: boolean;
}
