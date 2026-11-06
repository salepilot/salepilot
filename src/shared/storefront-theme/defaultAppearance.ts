import type { StoreAppearance, StoreTemplateId } from './appearance.constants';
import { STORE_TEMPLATES, defaultSectionsFor } from './templates.constants';

export type { StoreAppearance } from './appearance.constants';

/**
 * Apariencia por defecto: plantilla `essential` con los tokens vigentes del sistema (src/index.css),
 * sin imágenes. Es lo que ve una tienda que aún no personalizó nada y el respaldo cuando la API no
 * trae el bloque `appearance`.
 */
export const DEFAULT_APPEARANCE: StoreAppearance = {
  templateId: 'essential',
  colors: { primary: '#4f46e5', accent: null },
  fontPairId: 'system',
  radius: 'md',
  density: 'comfortable',
  sections: defaultSectionsFor('essential'),
  content: { announcement: null, heroTitle: null, heroSubtitle: null, storyTitle: null, storyBody: null, steps: [] },
  product: { showRelated: true },
  cart: { showSuggestions: true },
  logo: null,
  hero: null,
  story: null,
};

/**
 * Cambia de plantilla conservando lo que el negocio ya personalizó (colores, fuente, radio, densidad e
 * imágenes). Las secciones de la plantilla nueva toman su estado anterior si existía y, si no, su valor por
 * defecto. Sin `previous` parte de los valores iniciales de la plantilla.
 */
export const createAppearanceForTemplate = (templateId: StoreTemplateId, previous?: StoreAppearance): StoreAppearance => {
  if (!previous) {
    return { ...DEFAULT_APPEARANCE, templateId, ...STORE_TEMPLATES[templateId].defaults, sections: defaultSectionsFor(templateId) };
  }
  const previousEnabled = new Map(previous.sections.map(({ key, enabled }) => [key, enabled]));
  return {
    ...previous,
    templateId,
    sections: STORE_TEMPLATES[templateId].sections.map(({ key, required, enabledByDefault }) => ({
      key,
      // Una sección obligatoria de la plantilla nueva queda activa aunque en la anterior estuviera apagada.
      enabled: required || (previousEnabled.get(key) ?? enabledByDefault),
    })),
  };
};
