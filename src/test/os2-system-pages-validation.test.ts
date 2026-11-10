import { describe, expect, it } from 'vitest';
import {
  SECTION_SCHEMAS,
  createCartTemplate,
  createCollectionTemplate,
  createNotFoundTemplate,
  createProductTemplate,
  createAppearanceForTemplate,
  createSearchTemplate,
  fromLegacyAppearance,
  hasTemplateErrors,
  resolveTemplateDocument,
  validateAppearanceDocumentTemplates,
  validateTemplateDocument,
  type AppearanceDocument,
  type SectionInstance,
  type TemplateDocument,
  type TemplatePage,
} from '@/shared/storefront-theme';

const SAVE_OPTIONS = { allowLocalImages: true, allowBlobImages: false, requireAlt: true } as const;

const PAGES: readonly { page: TemplatePage; create: () => TemplateDocument }[] = [
  { page: 'collection', create: createCollectionTemplate },
  { page: 'search', create: createSearchTemplate },
  { page: 'not_found', create: createNotFoundTemplate },
  { page: 'cart', create: createCartTemplate },
];

const section = (type: string): SectionInstance => ({
  type,
  enabled: true,
  settings: { custom: 'se conserva' },
  blocks: {},
  blockOrder: [],
});

const withSection = (document: TemplateDocument, id: string, instance: SectionInstance): TemplateDocument => ({
  ...document,
  order: [...document.order, id],
  sections: { ...document.sections, [id]: instance },
});

const appearanceDocument = (templates: Record<string, TemplateDocument>): AppearanceDocument => ({
  ...fromLegacyAppearance(createAppearanceForTemplate('essential')),
  templates,
});

describe('Validación OS 2.0: páginas de sistema', () => {
  it.each(PAGES)('una sección desconocida en $page es solo una advertencia y la plantilla sigue siendo válida', ({ create }) => {
    const issues = validateTemplateDocument(
      withSection(create(), 'future_1', section('future_section')),
      SECTION_SCHEMAS,
      SAVE_OPTIONS,
    );

    expect(issues).toEqual([{ path: 'sections.future_1.type', code: 'section_unknown', severity: 'warning' }]);
    expect(hasTemplateErrors(issues)).toBe(false);
  });

  it('una sección de otra página se reporta con la ruta de la sección', () => {
    const search = withSection(createSearchTemplate(), 'cart_1', section('cart_contents'));
    const cart = withSection(createCartTemplate(), 'search_1', section('search_results'));
    const notFound = withSection(createNotFoundTemplate(), 'hero_1', section('hero'));

    expect(validateTemplateDocument(search, SECTION_SCHEMAS, SAVE_OPTIONS)).toContainEqual(
      expect.objectContaining({ path: 'sections.cart_1.type', code: 'section_page' }),
    );
    expect(validateTemplateDocument(cart, SECTION_SCHEMAS, SAVE_OPTIONS)).toContainEqual(
      expect.objectContaining({ path: 'sections.search_1.type', code: 'section_page' }),
    );
    expect(validateTemplateDocument(notFound, SECTION_SCHEMAS, SAVE_OPTIONS)).toContainEqual(
      expect.objectContaining({ path: 'sections.hero_1.type', code: 'section_page' }),
    );
  });

  it('una segunda sección del sistema supera el límite', () => {
    const document = withSection(createCollectionTemplate(), 'listing_2', section('collection_listing'));

    expect(validateTemplateDocument(document, SECTION_SCHEMAS, SAVE_OPTIONS)).toContainEqual(
      expect.objectContaining({ path: 'sections.listing_2.type', code: 'section_limit' }),
    );
  });

  it('el documento completo devuelve rutas templates.<página>.sections.* y la página de cada aviso', () => {
    const document = appearanceDocument({
      product: createProductTemplate(),
      collection: withSection(createCollectionTemplate(), 'future_1', section('future_section')),
      search: withSection(createSearchTemplate(), 'cart_1', section('cart_contents')),
      not_found: createNotFoundTemplate(),
      cart: createCartTemplate(),
    });

    const issues = validateAppearanceDocumentTemplates(document, SAVE_OPTIONS);

    expect(issues).toContainEqual({
      page: 'collection',
      path: 'templates.collection.sections.future_1.type',
      code: 'section_unknown',
      severity: 'warning',
    });
    expect(issues).toContainEqual(
      expect.objectContaining({ page: 'search', path: 'templates.search.sections.cart_1.type', code: 'section_page' }),
    );
    expect(issues.filter((issue) => issue.page === 'cart' || issue.page === 'not_found')).toEqual([]);
  });

  it('sin plantilla de la página no hay documento que pintar; las demás siguen disponibles', () => {
    const document = appearanceDocument({ search: createSearchTemplate(), cart: createCartTemplate() });

    expect(resolveTemplateDocument(document, 'search')).not.toBeNull();
    expect(resolveTemplateDocument(document, 'cart')).not.toBeNull();
    expect(resolveTemplateDocument(document, 'collection')).toBeNull();
    expect(resolveTemplateDocument(document, 'not_found')).toBeNull();
    expect(resolveTemplateDocument(undefined, 'search')).toBeNull();
  });

  it('una plantilla inválida invalida el documento completo, como ya ocurre con la ficha', () => {
    const invalid = createCartTemplate();
    invalid.order = ['missing_section'];
    const document = appearanceDocument({ search: createSearchTemplate(), cart: invalid });

    expect(resolveTemplateDocument(document, 'cart')).toBeNull();
    expect(resolveTemplateDocument(document, 'search')).toBeNull();
  });
});
