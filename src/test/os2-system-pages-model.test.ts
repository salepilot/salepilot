import { describe, expect, it } from 'vitest';
import {
  SECTION_SCHEMAS,
  availableSectionSchemas,
  canAddSection,
  createCartTemplate,
  createCollectionTemplate,
  createNotFoundTemplate,
  createSearchTemplate,
  duplicateSection,
  hasTemplateErrors,
  removeSection,
  setSectionEnabled,
  validateTemplateDocument,
  type TemplateDocument,
  type TemplatePage,
} from '@/shared/storefront-theme';

interface SystemPageCase {
  page: TemplatePage;
  create: () => TemplateDocument;
  systemType: string;
}

const SYSTEM_PAGES: readonly SystemPageCase[] = [
  { page: 'collection', create: createCollectionTemplate, systemType: 'collection_listing' },
  { page: 'search', create: createSearchTemplate, systemType: 'search_results' },
  { page: 'not_found', create: createNotFoundTemplate, systemType: 'not_found_message' },
  { page: 'cart', create: createCartTemplate, systemType: 'cart_contents' },
];

const SAVE_OPTIONS = { allowLocalImages: true, allowBlobImages: false, requireAlt: true } as const;

const typesOf = (document: TemplateDocument): string[] =>
  document.order.map((sectionId) => document.sections[sectionId]?.type ?? '');

describe('Modelo OS 2.0: páginas de sistema (categoría, búsqueda, 404 y carrito)', () => {
  it.each(SYSTEM_PAGES)('el preset de $page crea solo su sección del sistema, activa y válida', ({ page, create, systemType }) => {
    const template = create();

    expect(template.page).toBe(page);
    expect(typesOf(template)).toEqual([systemType]);
    expect(Object.values(template.sections).every((section) => section.enabled)).toBe(true);

    const issues = validateTemplateDocument(template, SECTION_SCHEMAS, SAVE_OPTIONS);
    expect(issues).toEqual([]);
    expect(hasTemplateErrors(issues)).toBe(false);
  });

  it.each(SYSTEM_PAGES)('la sección $systemType es del sistema: no se oculta, quita, duplica ni se ofrece otra vez', ({ create, systemType }) => {
    const template = create();
    const id = template.order[0] ?? '';
    const schema = SECTION_SCHEMAS[systemType];

    expect(schema).toMatchObject({ locked: true, limit: 1 });
    expect(setSectionEnabled(template, id, false)).toBe(template);
    expect(removeSection(template, id)).toBe(template);
    expect(duplicateSection(template, id)).toBe(template);
    expect(schema && canAddSection(schema, template)).toBe(false);
    expect(availableSectionSchemas(template).map((candidate) => candidate.type)).not.toContain(systemType);
  });

  it('cada sección del sistema pertenece a una sola página', () => {
    for (const { page, systemType } of SYSTEM_PAGES) {
      expect(SECTION_SCHEMAS[systemType]?.enabledOn).toEqual([page]);
    }
  });

  it('en categoría y en 404 se ofrecen solo las cuatro secciones acordadas', () => {
    const extras = ['category_list', 'faq', 'image_banner', 'policy_highlights'];

    for (const create of [createCollectionTemplate, createNotFoundTemplate]) {
      const offered = availableSectionSchemas(create())
        .map((schema) => schema.type)
        .sort();
      expect(offered).toEqual(extras);
    }
  });

  it('búsqueda y carrito no ofrecen ninguna sección extra', () => {
    expect(availableSectionSchemas(createSearchTemplate())).toEqual([]);
    expect(availableSectionSchemas(createCartTemplate())).toEqual([]);
  });

  it('las secciones del inicio y de la ficha no aparecen en las páginas de sistema', () => {
    for (const { create } of SYSTEM_PAGES) {
      const offered = availableSectionSchemas(create()).map((schema) => schema.type);
      for (const type of ['hero', 'featured_products', 'product_info', 'product_related', 'testimonials']) {
        expect(offered).not.toContain(type);
      }
    }
  });
});
