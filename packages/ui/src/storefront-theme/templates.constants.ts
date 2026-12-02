import type { StoreAppearance, StoreFontPairId, StoreRadius, StoreSectionKey, StoreTemplateId } from './appearance.constants';
import { STOREFRONT_LAYOUTS } from './layouts.constants';

export interface TemplateSection {
  key: StoreSectionKey;
  /** Obligatoria: la plantilla no tiene sentido sin ella, así que no se puede apagar. */
  required: boolean;
  enabledByDefault: boolean;
}

export interface StoreTemplateDefinition {
  id: StoreTemplateId;
  /** Secciones que admite la plantilla, en su orden recomendado. El negocio puede activarlas, apagarlas y reordenarlas. */
  sections: readonly TemplateSection[];
  /** Valores iniciales al elegirla por primera vez; al cambiar de plantilla se conservan los del negocio. */
  defaults: { fontPairId: StoreFontPairId; radius: StoreRadius };
}

const section = (key: StoreSectionKey, required: boolean, enabledByDefault = true): TemplateSection => ({
  key,
  required,
  enabledByDefault,
});

export const STORE_TEMPLATES: Readonly<Record<StoreTemplateId, StoreTemplateDefinition>> = {
  essential: {
    id: 'essential',
    sections: [section('hero', false), section('categories', false), section('featured', true), section('testimonials', false, false), section('partners', false, false), section('faq', false, false), section('policies', false), section('contact', false, false)],
    defaults: { fontPairId: 'system', radius: 'md' },
  },
  showcase: {
    id: 'showcase',
    sections: [section('hero', true), section('featured', true), section('story', false), section('categories', false), section('testimonials', false, false), section('partners', false, false), section('faq', false, false), section('policies', false), section('contact', false, false)],
    defaults: { fontPairId: 'editorial', radius: 'sm' },
  },
  services: {
    id: 'services',
    sections: [section('hero', true), section('featured', true), section('how_it_works', false), section('story', false, false), section('testimonials', false, false), section('partners', false, false), section('faq', false, false), section('contact', true), section('policies', false)],
    defaults: { fontPairId: 'humanist', radius: 'lg' },
  },
};

export const STORE_TEMPLATE_IDS: readonly StoreTemplateId[] = ['essential', 'showcase', 'services'];

export const sectionsForAppearance = (
  appearance: Pick<StoreAppearance, 'layoutId' | 'templateId'>,
): readonly TemplateSection[] => {
  if (appearance.layoutId) return STOREFRONT_LAYOUTS[appearance.layoutId].sections;
  return STORE_TEMPLATES[appearance.templateId].sections;
};

/** Lista de secciones de la plantilla con sus valores por defecto. */
export const defaultSectionsFor = (templateId: StoreTemplateId): StoreAppearance['sections'] =>
  STORE_TEMPLATES[templateId].sections.map(({ key, enabledByDefault }) => ({ key, enabled: enabledByDefault }));

export const defaultSectionsForLayout = (layoutId: keyof typeof STOREFRONT_LAYOUTS): StoreAppearance['sections'] =>
  STOREFRONT_LAYOUTS[layoutId].sections.map(({ key, enabledByDefault }) => ({ key, enabled: enabledByDefault }));
