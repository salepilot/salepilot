import type { components } from '@salepilot/contract';
import type { StoreAppearance, StoreSectionKey } from '../../appearance.constants';
import { STOREFRONT_LAYOUTS, type StorefrontLayoutId } from '../../layouts.constants';
import { SECTION_TYPES, type SectionType } from '../schema/section';
import { sectionSchemaFor } from '../registry/schemas';
import { createSectionInstance } from '../editor/model';

type StoreAppearanceDocument = components['schemas']['StoreAppearanceDocument'];
type StoreTemplateSection = components['schemas']['StoreTemplateSection'];

/**
 * Relación entre la sección curada de la tienda y el tipo de sección del documento OS 2.0.
 * El documento es la fuente de verdad para la tienda; al cambiar de estructura hay que mantenerlo alineado.
 */
const SECTION_TYPE_BY_KEY: Readonly<Record<StoreSectionKey, SectionType>> = {
  hero: SECTION_TYPES.hero,
  banners: SECTION_TYPES.imageBanner,
  categories: SECTION_TYPES.categoryList,
  featured: SECTION_TYPES.featuredProducts,
  story: SECTION_TYPES.imageText,
  how_it_works: SECTION_TYPES.howItWorks,
  testimonials: SECTION_TYPES.testimonials,
  partners: SECTION_TYPES.partners,
  faq: SECTION_TYPES.faq,
  contact: SECTION_TYPES.contact,
  policies: SECTION_TYPES.policyHighlights,
};

const nextSectionId = (base: string, used: ReadonlySet<string>): string => {
  let index = 1;
  let candidate = `${base}_${index}`;
  while (used.has(candidate)) {
    index += 1;
    candidate = `${base}_${index}`;
  }
  return candidate;
};

export interface AppliedLayoutHome {
  document: StoreAppearanceDocument;
  /** Estado de las secciones curadas, alineado con las instancias que quedaron en el documento. */
  sections: StoreAppearance['sections'];
}

/**
 * Reconstruye `document.templates.home` con el orden y las secciones recomendadas por una estructura,
 * conservando la instancia (contenido, bloques y estado) de las secciones que ya existían.
 *
 * Sin esto, una tienda con documento OS 2.0 cambia la etiqueta de la estructura pero sigue pintando el
 * documento anterior. Las secciones que no pertenecen a la nueva estructura se retiran del orden (la
 * persona puede deshacer el cambio); las comunes conservan su contenido y su estado de activación.
 */
export const applyLayoutToHomeDocument = (
  document: StoreAppearanceDocument,
  layoutId: StorefrontLayoutId,
  previousSections: StoreAppearance['sections'],
): AppliedLayoutHome => {
  const home = document.templates.home;
  if (!home) return { document, sections: previousSections };

  const previousEnabled = new Map(previousSections.map(({ key, enabled }) => [key, enabled]));
  const usedIds = new Set<string>();
  const sections: Record<string, StoreTemplateSection> = {};
  const order: string[] = [];
  const nextSections: StoreAppearance['sections'] = [];

  for (const layoutSection of STOREFRONT_LAYOUTS[layoutId].sections) {
    const type = SECTION_TYPE_BY_KEY[layoutSection.key];
    const existing = Object.entries(home.sections).find(
      ([id, section]) => !usedIds.has(id) && section.type === type,
    );

    let id: string;
    let instance: StoreTemplateSection;

    if (existing) {
      [id, instance] = existing;
      // Una sección común conserva su estado; una que vuelve a la estructura recupera el valor recomendado.
      const wasInPreviousLayout = previousEnabled.has(layoutSection.key);
      instance = {
        ...instance,
        enabled: layoutSection.required || (wasInPreviousLayout ? instance.enabled : layoutSection.enabledByDefault),
      };
    } else {
      const schema = sectionSchemaFor(type);
      if (!schema) continue;
      id = nextSectionId(type, new Set([...Object.keys(home.sections), ...Object.keys(sections)]));
      instance = {
        ...createSectionInstance(schema),
        enabled:
          layoutSection.required ||
          (previousEnabled.get(layoutSection.key) ?? layoutSection.enabledByDefault),
      };
    }

    usedIds.add(id);
    order.push(id);
    sections[id] = instance;
    nextSections.push({ key: layoutSection.key, enabled: instance.enabled });
  }

  // Conserva las secciones de la estructura anterior, apagadas y al final. Así cambiar de estructura no
  // borra el contenido si la persona vuelve atrás; al reactivarlas, la lista del editor las muestra.
  for (const id of [...home.order, ...Object.keys(home.sections)]) {
    const instance = home.sections[id];
    if (!instance || usedIds.has(id)) continue;
    usedIds.add(id);
    order.push(id);
    sections[id] = { ...instance, enabled: false };
  }

  return {
    document: {
      ...document,
      templates: {
        ...document.templates,
        home: { ...home, order, sections },
      },
    },
    sections: nextSections,
  };
};

