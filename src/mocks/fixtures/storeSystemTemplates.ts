import {
  createAppearanceForTemplate,
  createCartTemplate,
  createCollectionTemplate,
  createNotFoundTemplate,
  createSearchTemplate,
  fromLegacyAppearance,
  type StoreAppearance,
  type TemplateDocument,
} from '@/shared/storefront-theme';

/** Sección extra de ejemplo para ver que las páginas de sistema aceptan secciones del documento. */
const withFaq = (template: TemplateDocument): TemplateDocument => ({
  ...template,
  order: [...template.order, 'faq_1'],
  sections: {
    ...template.sections,
    faq_1: {
      type: 'faq',
      enabled: true,
      settings: { heading: 'Preguntas frecuentes' },
      blocks: {
        item_1: {
          type: 'faq_item',
          enabled: true,
          settings: { question: '¿Cuánto tarda el envío?', answer: 'Entre 2 y 5 días hábiles según la ciudad.' },
        },
      },
      blockOrder: ['item_1'],
    },
  },
});

/**
 * Escenario `?mock=storetemplates`: añade al documento publicado las plantillas de categoría, búsqueda,
 * carrito y 404. Categoría y 404 llevan además una sección de preguntas. Solo para recorrer la tienda en
 * desarrollo y en los recorridos responsive; no cambia la base simulada.
 */
export const withSystemTemplates = (appearance: StoreAppearance): StoreAppearance => {
  const document = appearance.document ?? fromLegacyAppearance(createAppearanceForTemplate('essential'));
  return {
    ...appearance,
    document: {
      ...document,
      templates: {
        ...document.templates,
        collection: withFaq(createCollectionTemplate()),
        search: createSearchTemplate(),
        not_found: withFaq(createNotFoundTemplate()),
        cart: createCartTemplate(),
      },
    },
  };
};
