import type { StoreAppearance, StoreTemplateId } from './appearance.constants';
import { STORE_TEMPLATES, defaultSectionsFor, defaultSectionsForLayout, sectionsForAppearance } from './templates.constants';
import { STOREFRONT_LAYOUTS, type StorefrontLayoutId } from './layouts.constants';
import { applyLayoutToHomeDocument } from './os2/migration/layoutDocument';

export type { StoreAppearance } from './appearance.constants';

/**
 * Apariencia por defecto: plantilla `essential` con los tokens vigentes del sistema (src/index.css),
 * sin imágenes. Es lo que ve una tienda que aún no personalizó nada y el respaldo cuando la API no
 * trae el bloque `appearance`.
 */
export const DEFAULT_APPEARANCE: StoreAppearance = {
  templateId: 'essential',
  layoutId: 'catalog_grid',
  colors: { primary: '#4f46e5', accent: null },
  fontPairId: 'system',
  radius: 'md',
  density: 'comfortable',
  sections: defaultSectionsForLayout('catalog_grid'),
  content: { announcement: null, heroTitle: null, heroSubtitle: null, storyTitle: null, storyBody: null, steps: [], faq: [], testimonials: [], testimonialsConfirmed: false },
  product: { showRelated: true },
  cart: { showSuggestions: true },
  heroVariant: 'template',
  listing: { defaultSort: 'popular' },
  partners: [],
  banners: [],
  logo: null,
  hero: null,
  story: null,
};

/**
 * Agrega las secciones que la plantilla admite y la apariencia guardada aún no conoce (por ejemplo, una sección
 * nueva en una tienda ya personalizada). Entran apagadas o como defina la plantilla, al final, para que nada cambie.
 */
export const completeSections = (appearance: StoreAppearance): StoreAppearance => {
  const known = new Set(appearance.sections.map((item) => item.key));
  const missing = sectionsForAppearance(appearance).filter((item) => !known.has(item.key));
  if (missing.length === 0) return appearance;
  return {
    ...appearance,
    sections: [...appearance.sections, ...missing.map(({ key, enabledByDefault }) => ({ key, enabled: enabledByDefault }))],
  };
};

/**
 * Cambia de plantilla conservando lo que el negocio ya personalizó (colores, fuente, radio, densidad e
 * imágenes). Las secciones de la plantilla nueva toman su estado anterior si existía y, si no, su valor por
 * defecto. Sin `previous` parte de los valores iniciales de la plantilla.
 */
export const createAppearanceForTemplate = (templateId: StoreTemplateId, previous?: StoreAppearance): StoreAppearance => {
  if (!previous) {
    const { layoutId: defaultLayoutId, ...base } = DEFAULT_APPEARANCE;
    void defaultLayoutId;
    return {
      ...base,
      templateId,
      ...STORE_TEMPLATES[templateId].defaults,
      sections: defaultSectionsFor(templateId),
    };
  }
  const previousEnabled = new Map(previous.sections.map(({ key, enabled }) => [key, enabled]));
  // Al cambiar de plantilla se abandona la estructura (layout) anterior: la clave se omite.
  const { layoutId: previousLayoutId, ...kept } = previous;
  void previousLayoutId;
  return {
    ...kept,
    templateId,
    sections: STORE_TEMPLATES[templateId].sections.map(({ key, required, enabledByDefault }) => ({
      key,
      // Una sección obligatoria de la plantilla nueva queda activa aunque en la anterior estuviera apagada.
      enabled: required || (previousEnabled.get(key) ?? enabledByDefault),
    })),
  };
};

export const createAppearanceForLayout = (layoutId: StorefrontLayoutId, previous?: StoreAppearance): StoreAppearance => {
  const layout = STOREFRONT_LAYOUTS[layoutId];
  const appearance = createAppearanceForTemplate(layout.legacyTemplateId, previous);
  const previousEnabled = new Map((previous?.sections ?? []).map(({ key, enabled }) => [key, enabled]));

  const next: StoreAppearance = {
    ...appearance,
    layoutId,
    sections: layout.sections.map(({ key, required, enabledByDefault }) => ({
      key,
      enabled: required || (previousEnabled.get(key) ?? enabledByDefault),
    })),
  };

  if (!next.document) return next;

  // Una tienda con documento OS 2.0 pinta ese documento, no la lista curada. Al cambiar de estructura
  // hay que reordenar sus secciones para que la etiqueta y la tienda digan lo mismo.
  const synced = applyLayoutToHomeDocument(next.document, layoutId, previous?.sections ?? []);
  return { ...next, sections: synced.sections, document: synced.document };
};
