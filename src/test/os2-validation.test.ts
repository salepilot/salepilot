import { describe, expect, it } from 'vitest';
import {
  SECTION_SCHEMAS,
  hasTemplateErrors,
  issuesForSection,
  settingsErrors,
  validateAppearanceDocumentTemplates,
  validateTemplateDocument,
  type AppearanceDocument,
  type SectionInstance,
  type SectionSchema,
  type SettingValue,
  type StoreAppearanceImage,
  type TemplateDocument,
  type TemplateIssue,
  type ValidateTemplateOptions,
} from '@/shared/storefront-theme';

const image = (patch: Partial<StoreAppearanceImage> = {}): StoreAppearanceImage => ({
  url: 'https://cdn.ejemplo.co/imagen.webp',
  alt: 'Imagen de prueba',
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

const template = (sections: Record<string, SectionInstance>, order = Object.keys(sections), page: TemplateDocument['page'] = 'home'): TemplateDocument => ({
  schemaVersion: 1,
  page,
  order,
  sections,
});

const appearanceDocument = (home: TemplateDocument): AppearanceDocument => ({
  schemaVersion: 1,
  tokens: {
    colors: { primary: '#1d4ed8', accent: null },
    fontPairId: 'system',
    radius: 'md',
    density: 'comfortable',
    logo: null,
  },
  templates: { home },
});

const paths = (issues: readonly TemplateIssue[]): string[] => issues.map((issue) => issue.path);
const codes = (issues: readonly TemplateIssue[]): string[] => issues.map((issue) => issue.code);
const validate = (
  document: TemplateDocument,
  options: ValidateTemplateOptions = {},
  schemas: Readonly<Record<string, SectionSchema>> = SECTION_SCHEMAS,
) => validateTemplateDocument(document, schemas, options);

const PREVIEW_OPTIONS: ValidateTemplateOptions = { allowLocalImages: true, allowBlobImages: true, requireAlt: false };
const SAVE_OPTIONS: ValidateTemplateOptions = { allowLocalImages: true, allowBlobImages: false, requireAlt: true };

const colorSchema: SectionSchema = {
  type: 'color_demo',
  nameKey: 'theme.sections.imageBanner.name',
  enabledOn: ['home'],
  settings: [{ type: 'color', id: 'tone', labelKey: 'theme.sections.imageBanner.title', default: '#1d4ed8' }],
};

const blockLimitSchema: SectionSchema = {
  type: 'block_limit_demo',
  nameKey: 'theme.sections.faq.name',
  enabledOn: ['home'],
  maxBlocks: 1,
  settings: [],
  blocks: [
    {
      type: 'item',
      nameKey: 'theme.blocks.faqItem.name',
      limit: 2,
      settings: [],
    },
  ],
};

const lockedSchema: SectionSchema = {
  type: 'locked_demo',
  nameKey: 'theme.sections.policyHighlights.name',
  enabledOn: ['home'],
  locked: true,
  settings: [],
};

describe('Validación OS 2.0: imágenes y enlaces', () => {
  it('rechaza javascript: siempre y blob: al guardar, pero permite blob: en la vista previa', () => {
    const hostile = template({
      hero_1: section('hero', { image: image({ url: 'javascript:alert(1)' }) }),
    });
    expect(paths(validate(hostile))).toContain('sections.hero_1.settings.image.url');
    expect(codes(validate(hostile))).toContain('image_url');
    expect(validate(hostile, PREVIEW_OPTIONS).some((issue) => issue.path.endsWith('.url'))).toBe(true);

    const local = template({
      hero_1: section('hero', { image: image({ url: 'blob:http://localhost/imagen.webp' }) }),
    });
    expect(codes(validate(local, SAVE_OPTIONS))).toContain('image_url');
    expect(codes(validate(local, PREVIEW_OPTIONS))).not.toContain('image_url');

    const stored = template({
      hero_1: section('hero', { image: image({ url: 'data:image/png;base64,AAAA' }) }),
    });
    expect(codes(validate(stored, SAVE_OPTIONS))).not.toContain('image_url');
  });

  it('exige alt al guardar y lo permite vacío en la vista previa', () => {
    const document = template({
      hero_1: section('hero', { image: image({ alt: '' }) }),
    });

    expect(validate(document)).toContainEqual({ path: 'sections.hero_1.settings.image.alt', code: 'image_alt', severity: 'error' });
    expect(validate(document, SAVE_OPTIONS)).toContainEqual({
      path: 'sections.hero_1.settings.image.alt',
      code: 'image_alt',
      severity: 'error',
    });
    expect(validate(document, PREVIEW_OPTIONS).filter((issue) => issue.code === 'image_alt')).toEqual([]);
  });

  it('valida las medidas, el encuadre y el tipo de la imagen', () => {
    const document = template({
      hero_1: section('hero', {
        image: { url: image().url, alt: 'x', width: 0, height: -1, focalX: 2, focalY: -1 },
      }),
      hero_2: section('hero', { image: 'no-es-una-imagen' }),
    });
    expect(validate(document, SAVE_OPTIONS)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'sections.hero_1.settings.image.width', code: 'image_size' }),
        expect.objectContaining({ path: 'sections.hero_1.settings.image.height', code: 'image_size' }),
        expect.objectContaining({ path: 'sections.hero_1.settings.image.focalX', code: 'image_focal' }),
        expect.objectContaining({ path: 'sections.hero_1.settings.image.focalY', code: 'image_focal' }),
        expect.objectContaining({ path: 'sections.hero_2.settings.image', code: 'image_invalid' }),
      ]),
    );
  });

  it('un enlace del negocio solo acepta http(s) y admite vacío', () => {
    const invalid = template({
      social_1: section(
        'social_media',
        { heading: '', layout: 'row', alignment: 'center', size: 'medium', showLabels: false },
        {
          blocks: {
            social_1: { type: 'social_link', enabled: true, settings: { network: 'instagram', url: 'javascript:alert(1)' } },
            social_2: { type: 'social_link', enabled: true, settings: { network: 'instagram', url: 'blob:http://localhost/x' } },
            social_3: { type: 'social_link', enabled: true, settings: { network: 'instagram', url: '' } },
            social_4: { type: 'social_link', enabled: true, settings: { network: 'instagram', url: 'https://instagram.com/tienda' } },
          },
          blockOrder: ['social_1', 'social_2', 'social_3', 'social_4'],
        },
      ),
    });

    const found = validate(invalid, SAVE_OPTIONS);
    expect(found.filter((issue) => issue.code === 'url_scheme').map((issue) => issue.path)).toEqual([
      'sections.social_1.blocks.social_1.settings.url',
      'sections.social_1.blocks.social_2.settings.url',
    ]);
  });
});

describe('Validación OS 2.0: ajustes y límites', () => {
  it('valida opciones, rangos, colores y casillas', () => {
    const document = template({
      social_1: section('social_media', {
        heading: '',
        layout: 'diagonal',
        alignment: 'center',
        size: 'medium',
        showLabels: 'sí',
      }),
      featured_1: section('featured_products', { heading: '', limit: 99, grid: 'template', showViewAll: true }),
      featured_2: section('featured_products', { heading: '', limit: 1, grid: 'template', showViewAll: true }),
      color_1: section('color_demo', { tone: 'azul' }),
    });
    const schemas = { ...SECTION_SCHEMAS, color_demo: colorSchema };
    const found = validate(document, {}, schemas);

    expect(found).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'sections.social_1.settings.layout', code: 'select_invalid' }),
        expect.objectContaining({ path: 'sections.social_1.settings.showLabels', code: 'checkbox_invalid' }),
        expect.objectContaining({ path: 'sections.featured_1.settings.limit', code: 'range_invalid' }),
        expect.objectContaining({ path: 'sections.featured_2.settings.limit', code: 'range_invalid' }),
        expect.objectContaining({ path: 'sections.color_1.settings.tone', code: 'color_invalid' }),
      ]),
    );

    const valid = template({
      social_1: section('social_media', { heading: '', layout: 'row', alignment: 'center', size: 'large', showLabels: true }),
      featured_1: section('featured_products', { heading: '', limit: 8, grid: 'template', showViewAll: false }),
      color_1: section('color_demo', { tone: '#be123c' }),
    });
    expect(validate(valid, {}, schemas)).toEqual([]);
  });

  it('valida texto, tipo y longitud', () => {
    const document = template({
      social_1: section('social_media', { heading: 42, layout: 'row', alignment: 'center', size: 'medium', showLabels: false }),
      social_2: section('social_media', { heading: 'x'.repeat(81), layout: 'row', alignment: 'center', size: 'medium', showLabels: false }),
    });
    const found = validate(document);
    expect(found).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'sections.social_1.settings.heading', code: 'text_invalid' }),
        expect.objectContaining({ path: 'sections.social_2.settings.heading', code: 'text_too_long' }),
      ]),
    );
  });

  it('rechaza una sección en una página donde no está permitida', () => {
    const document = template({ hero_1: section('hero', { title: '' }) }, ['hero_1'], 'product');
    expect(validate(document)).toContainEqual({ path: 'sections.hero_1.type', code: 'section_page', severity: 'error' });
  });

  it('respeta el límite de instancias de una sección', () => {
    const document = template(
      { hero_1: section('hero'), hero_2: section('hero') },
      ['hero_1', 'hero_2'],
    );
    expect(validate(document)).toContainEqual({ path: 'sections.hero_2.type', code: 'section_limit', severity: 'error' });
  });

  it('respeta maxBlocks y el límite de bloques por tipo', () => {
    const block = (type: string): { type: string; enabled: boolean; settings: Record<string, never> } => ({
      type,
      enabled: true,
      settings: {},
    });
    const tooManyForMax = template({
      block_limit_demo_1: section(
        'block_limit_demo',
        {},
        { blocks: { item_1: block('item'), item_2: block('item') }, blockOrder: ['item_1', 'item_2'] },
      ),
    });
    expect(validate(tooManyForMax, {}, { block_limit_demo: blockLimitSchema })).toContainEqual({
      path: 'sections.block_limit_demo_1.blockOrder',
      code: 'block_limit',
      severity: 'error',
    });

    const socialBlocks: Record<string, ReturnType<typeof block>> = {};
    const socialOrder: string[] = [];
    for (let index = 1; index <= 9; index += 1) {
      const id = `social_${index}`;
      socialBlocks[id] = block('social_link');
      socialOrder.push(id);
    }
    const tooManyByType = template({
      social_1: section(
        'social_media',
        { heading: '', layout: 'row', alignment: 'center', size: 'medium', showLabels: false },
        { blocks: socialBlocks, blockOrder: socialOrder },
      ),
    });
    const typeLimit = validate(tooManyByType).filter((issue) => issue.code === 'block_limit');
    expect(typeLimit.map((issue) => issue.path)).toEqual(
      expect.arrayContaining(['sections.social_1.blockOrder', 'sections.social_1.blocks.social_9.type']),
    );
  });

  it('una sección de sistema no puede quedar desactivada', () => {
    const document = template({ system_1: section('locked_demo', {}, { enabled: false }) });
    expect(validate(document, {}, { locked_demo: lockedSchema })).toContainEqual({
      path: 'sections.system_1.enabled',
      code: 'section_locked',
      severity: 'error',
    });
  });

  it('detecta orden duplicado, referencias faltantes y secciones huérfanas', () => {
    const document = template(
      { hero_1: section('hero'), orphan_1: section('faq') },
      ['hero_1', 'hero_1', 'missing_1'],
    );
    const found = validate(document);
    expect(found).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'order.hero_1', code: 'section_duplicate' }),
        expect.objectContaining({ path: 'order.missing_1', code: 'section_missing' }),
        expect.objectContaining({ path: 'sections.orphan_1', code: 'section_orphan' }),
      ]),
    );
  });

  it('conserva secciones y bloques desconocidos como advertencias, no como errores', () => {
    const document = template({
      future_1: section('future_section', { whatever: true }),
      social_1: section(
        'social_media',
        { heading: '', layout: 'row', alignment: 'center', size: 'medium', showLabels: false },
        {
          blocks: {
            future_block_1: { type: 'future_block', enabled: true, settings: { custom: 'dato' } },
          },
          blockOrder: ['future_block_1'],
        },
      ),
    });

    const found = validate(document);
    expect(found).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'sections.future_1.type', code: 'section_unknown', severity: 'warning' }),
        expect.objectContaining({ path: 'sections.social_1.blocks.future_block_1.type', code: 'block_unknown', severity: 'warning' }),
      ]),
    );
    expect(hasTemplateErrors(found)).toBe(false);
    expect(hasTemplateErrors(validate(template({ hero_1: section('hero', { image: image({ alt: '' }) }) })))).toBe(true);
  });
});

describe('Validación OS 2.0: documento completo y ayudas del editor', () => {
  it('devuelve rutas completas templates.home.sections.* para el cliente y el mock', () => {
    const home = template({
      hero_1: section('hero', { image: image({ url: 'blob:http://localhost/hero.webp', alt: '' }) }),
      social_1: section(
        'social_media',
        { heading: '', layout: 'row', alignment: 'center', size: 'medium', showLabels: false },
        {
          blocks: {
            social_1: { type: 'social_link', enabled: true, settings: { network: 'instagram', url: 'javascript:alert(1)' } },
          },
          blockOrder: ['social_1'],
        },
      ),
    });
    const found = validateAppearanceDocumentTemplates(appearanceDocument(home), SAVE_OPTIONS);
    const foundPaths = found.map((issue) => issue.path);

    expect(found.every((issue) => issue.page === 'home')).toBe(true);
    expect(foundPaths).toContain('templates.home.sections.hero_1.settings.image.url');
    expect(foundPaths).toContain('templates.home.sections.hero_1.settings.image.alt');
    expect(foundPaths).toContain('templates.home.sections.social_1.blocks.social_1.settings.url');
  });

  it('separa los errores por sección y campo para pintarlos junto al control', () => {
    const issues: TemplateIssue[] = [
      { path: 'sections.hero_1.settings.title', code: 'text_too_long', severity: 'error' },
      { path: 'sections.hero_1.blocks.banner_1.settings.url', code: 'url_scheme', severity: 'error' },
      { path: 'sections.hero_1.type', code: 'section_limit', severity: 'warning' },
      { path: 'sections.other_1.settings.title', code: 'text_invalid', severity: 'error' },
    ];
    const sectionIssues = issuesForSection(issues, 'hero_1');

    expect(sectionIssues).toEqual([
      { code: 'text_too_long', messageKey: 'storeSettings.os2.issueTextTooLong', severity: 'error', path: 'settings.title' },
      { code: 'url_scheme', messageKey: 'storeSettings.os2.issueUrlScheme', severity: 'error', path: 'blocks.banner_1.settings.url' },
      { code: 'section_limit', messageKey: 'storeSettings.os2.issueSectionLimit', severity: 'warning', path: 'type' },
    ]);
    expect(settingsErrors(sectionIssues, 'settings')).toEqual({
      title: expect.objectContaining({ code: 'text_too_long' }),
    });
    expect(settingsErrors(sectionIssues, 'blocks.banner_1.settings')).toEqual({
      url: expect.objectContaining({ code: 'url_scheme' }),
    });
  });
});
