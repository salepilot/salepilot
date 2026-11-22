import { describe, expect, it } from 'vitest';
import {
  SECTION_SCHEMAS,
  createProductTemplate,
  hasTemplateErrors,
  validateAppearanceDocumentTemplates,
  validateTemplateDocument,
  type AppearanceDocument,
  type SectionInstance,
  type SectionSchema,
  type SettingValue,
  type StoreAppearanceImage,
  type TemplateDocument,
  type ValidateTemplateOptions,
} from '@/shared/storefront-theme';
import { expectDefined } from './expectDefined';

const SAVE_OPTIONS: ValidateTemplateOptions = { allowLocalImages: true, allowBlobImages: false, requireAlt: true };

const image = (patch: Partial<StoreAppearanceImage> = {}): StoreAppearanceImage => ({
  url: 'https://cdn.ejemplo.co/producto.webp',
  alt: 'Producto de prueba',
  width: 1200,
  height: 800,
  focalX: 0.5,
  focalY: 0.5,
  ...patch,
});

const section = (
  type: string,
  settings: Record<string, SettingValue> = {},
  patch: Partial<SectionInstance> = {},
): SectionInstance => ({
  type,
  enabled: true,
  settings,
  blocks: {},
  blockOrder: [],
  ...patch,
});

const productTemplate = (): TemplateDocument => createProductTemplate();

const withSection = (document: TemplateDocument, id: string, instance: SectionInstance): TemplateDocument => ({
  ...document,
  order: [...document.order, id],
  sections: { ...document.sections, [id]: instance },
});

const appearanceDocument = (product: TemplateDocument): AppearanceDocument => ({
  schemaVersion: 1,
  tokens: {
    colors: { primary: '#1d4ed8', accent: null },
    fontPairId: 'system',
    radius: 'md',
    density: 'comfortable',
    logo: null,
  },
  templates: { product },
});

const demoSchema: SectionSchema = {
  type: 'product_demo',
  nameKey: 'theme.sections.productDescription.name',
  enabledOn: ['product'],
  maxBlocks: 1,
  settings: [
    { type: 'text', id: 'title', labelKey: 'theme.sections.productDescription.heading', maxLength: 10, default: '' },
    { type: 'url', id: 'link', labelKey: 'theme.sections.productRelated.heading', default: '' },
    { type: 'image_picker', id: 'image', labelKey: 'theme.sections.productInfo.name', default: null },
    { type: 'color', id: 'tone', labelKey: 'theme.sections.productInfo.name', default: '#1d4ed8' },
    {
      type: 'select',
      id: 'layout',
      labelKey: 'theme.sections.productInfo.name',
      options: [{ value: 'row', labelKey: 'theme.options.row' }],
      default: 'row',
    },
    { type: 'range', id: 'count', labelKey: 'theme.sections.productRelated.limit', min: 1, max: 4, default: 2 },
    { type: 'checkbox', id: 'visible', labelKey: 'theme.sections.productInfo.name', default: true },
  ],
  blocks: [{ type: 'item', nameKey: 'theme.blocks.faqItem.name', limit: 1, settings: [] }],
};

const demoBlock = (type: string): { type: string; enabled: boolean; settings: Record<string, SettingValue> } => ({
  type,
  enabled: true,
  settings: {},
});

describe('Validación OS 2.0: plantilla de producto', () => {
  it('acepta la plantilla creada por el preset', () => {
    const issues = validateTemplateDocument(productTemplate(), SECTION_SCHEMAS, SAVE_OPTIONS);
    expect(issues).toEqual([]);
    expect(hasTemplateErrors(issues)).toBe(false);
  });

  it('valida título, rangos y páginas con rutas de la ficha', () => {
    const document = withSection(
      withSection(productTemplate(), 'hero_1', section('hero', { title: '' })),
      'related_2',
      section('product_related', { heading: '', limit: 4 }),
    );
    const descriptionId = document.order.find((id) => document.sections[id]?.type === 'product_description') ?? '';
    const relatedId = document.order.find((id) => document.sections[id]?.type === 'product_related') ?? '';
    document.sections[descriptionId] = {
      ...expectDefined(document.sections[descriptionId]),
      settings: { heading: 'x'.repeat(81), showSpecifications: true },
    };
    document.sections[relatedId] = {
      ...expectDefined(document.sections[relatedId]),
      settings: { heading: '', limit: 99 },
    };

    const issues = validateTemplateDocument(document, SECTION_SCHEMAS, SAVE_OPTIONS);

    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: `sections.${descriptionId}.settings.heading`, code: 'text_too_long' }),
        expect.objectContaining({ path: `sections.${relatedId}.settings.limit`, code: 'range_invalid' }),
        expect.objectContaining({ path: 'sections.hero_1.type', code: 'section_page' }),
        expect.objectContaining({ path: 'sections.related_2.type', code: 'section_limit' }),
      ]),
    );
  });

  it('valida URLs, alt, opciones, colores, rangos, casillas y bloques en una sección de producto', () => {
    const document = withSection(productTemplate(), 'demo_1', {
      type: 'product_demo',
      enabled: true,
      settings: {
        title: 'x'.repeat(11),
        link: 'javascript:alert(1)',
        image: image({ url: 'blob:http://localhost/producto.webp', alt: '' }),
        tone: 'azul',
        layout: 'grid',
        count: 9,
        visible: 'sí',
      },
      blocks: {
        item_1: demoBlock('item'),
        item_2: demoBlock('item'),
      },
      blockOrder: ['item_1', 'item_2'],
    });
    const schemas = { ...SECTION_SCHEMAS, product_demo: demoSchema };

    const issues = validateTemplateDocument(document, schemas, SAVE_OPTIONS);

    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'sections.demo_1.settings.title', code: 'text_too_long' }),
        expect.objectContaining({ path: 'sections.demo_1.settings.link', code: 'url_scheme' }),
        expect.objectContaining({ path: 'sections.demo_1.settings.image.url', code: 'image_url' }),
        expect.objectContaining({ path: 'sections.demo_1.settings.image.alt', code: 'image_alt' }),
        expect.objectContaining({ path: 'sections.demo_1.settings.tone', code: 'color_invalid' }),
        expect.objectContaining({ path: 'sections.demo_1.settings.layout', code: 'select_invalid' }),
        expect.objectContaining({ path: 'sections.demo_1.settings.count', code: 'range_invalid' }),
        expect.objectContaining({ path: 'sections.demo_1.settings.visible', code: 'checkbox_invalid' }),
        expect.objectContaining({ path: 'sections.demo_1.blockOrder', code: 'block_limit' }),
        expect.objectContaining({ path: 'sections.demo_1.blocks.item_2.type', code: 'block_limit' }),
      ]),
    );
  });

  it('devuelve rutas completas templates.product.* y conserva secciones desconocidas como advertencia', () => {
    const document = withSection(productTemplate(), 'future_1', section('future_section', { custom: 'se conserva' }));
    const relatedId = document.order.find((id) => document.sections[id]?.type === 'product_related') ?? '';
    document.sections[relatedId] = {
      ...expectDefined(document.sections[relatedId]),
      settings: { heading: '', limit: 99 },
    };

    const issues = validateAppearanceDocumentTemplates(appearanceDocument(document), SAVE_OPTIONS);
    const paths = issues.map((issue) => issue.path);

    expect(issues.every((issue) => issue.page === 'product')).toBe(true);
    expect(paths).toContain(`templates.product.sections.${relatedId}.settings.limit`);
    expect(issues).toContainEqual({
      page: 'product',
      path: 'templates.product.sections.future_1.type',
      code: 'section_unknown',
      severity: 'warning',
    });
    expect(hasTemplateErrors(issues)).toBe(true);

    const onlyUnknown = validateTemplateDocument(
      withSection(productTemplate(), 'future_1', section('future_section', { custom: 'se conserva' })),
      SECTION_SCHEMAS,
      SAVE_OPTIONS,
    );
    expect(onlyUnknown).toEqual([
      { path: 'sections.future_1.type', code: 'section_unknown', severity: 'warning' },
    ]);
    expect(hasTemplateErrors(onlyUnknown)).toBe(false);
  });
});
