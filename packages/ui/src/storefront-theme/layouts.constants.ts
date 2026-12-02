import type { StoreAppearance, StoreSectionKey, StoreTemplateId } from './appearance.constants';

export type StorefrontLayoutId = NonNullable<StoreAppearance['layoutId']>;

export interface StorefrontLayoutSection {
  key: StoreSectionKey;
  required: boolean;
  enabledByDefault: boolean;
}

export interface StorefrontLayoutDefinition {
  id: StorefrontLayoutId;
  legacyTemplateId: StoreTemplateId;
  /** El hero toma la imagen del producto protagonista: el editor no ofrece imagen propia de portada. */
  heroUsesProductImage?: boolean;
  /** La estructura tiene un renderizador propio y no consume el documento OS 2.0 de secciones. */
  dedicatedTemplate?: boolean;
  sections: readonly StorefrontLayoutSection[];
}

const section = (key: StoreSectionKey, required: boolean, enabledByDefault = true): StorefrontLayoutSection => ({
  key,
  required,
  enabledByDefault,
});

export const STOREFRONT_LAYOUT_IDS = [
  'catalog_grid',
  'monoproduct_hero',
  'editorial_magazine',
  'minimalist',
  'promotional_retail',
  'visual_shopping',
] as const satisfies readonly StorefrontLayoutId[];

/** Estructuras que el negocio puede elegir; el orden es el de la galería. */
export const ACTIVE_STOREFRONT_LAYOUT_IDS = STOREFRONT_LAYOUT_IDS;

export type ActiveStorefrontLayoutId = (typeof ACTIVE_STOREFRONT_LAYOUT_IDS)[number];

export const STOREFRONT_LAYOUTS: Readonly<Record<StorefrontLayoutId, StorefrontLayoutDefinition>> = {
  catalog_grid: {
    id: 'catalog_grid',
    legacyTemplateId: 'essential',
    dedicatedTemplate: true,
    sections: [section('banners', false, false), section('categories', false), section('featured', true), section('policies', false)],
  },
  monoproduct_hero: {
    id: 'monoproduct_hero',
    legacyTemplateId: 'showcase',
    heroUsesProductImage: true,
    dedicatedTemplate: true,
    sections: [section('hero', true), section('banners', false, false), section('featured', true), section('story', false), section('policies', false)],
  },
  editorial_magazine: {
    id: 'editorial_magazine',
    legacyTemplateId: 'showcase',
    sections: [
      section('hero', true),
      section('banners', false, false),
      section('story', false),
      section('featured', true),
      section('categories', false),
      section('testimonials', false, false),
      section('partners', false, false),
      section('faq', false, false),
      section('policies', false, false),
    ],
  },
  minimalist: {
    id: 'minimalist',
    legacyTemplateId: 'essential',
    sections: [section('banners', false, false), section('featured', true), section('categories', false, false), section('policies', false, false)],
  },
  promotional_retail: {
    id: 'promotional_retail',
    legacyTemplateId: 'essential',
    sections: [section('hero', false), section('banners', false), section('categories', false), section('featured', true), section('policies', false, false)],
  },
  visual_shopping: {
    id: 'visual_shopping',
    legacyTemplateId: 'showcase',
    sections: [section('hero', true), section('banners', false, false), section('story', false), section('featured', true), section('categories', false, false)],
  },
};
